import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RealtimeChannel, Session } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import { Alert, AppState } from 'react-native';
import { useFinance, useFinanceActions } from '../context/FinanceContext';
import { BACKUP_PREFIX, STORAGE_KEY } from '../data/storage';
import type { AppState as FinanceState, PartnerId } from '../types';
import { applyRemote, canonicalJson, diffForPush, ItemKind, itemKey, Snapshot, stateFromRemote, SyncItem } from './items';
import { parseAuthRedirect } from './authLink';
import { supabase } from './supabase';

/*
 * Offline-first sync with the couple's household in Supabase.
 * The phone keeps working on its local state; this provider pushes local changes
 * (debounced), pulls remote ones (on start, on resume and live via Realtime) and keeps
 * a snapshot of what's already agreed with the server so nothing is sent twice.
 */

const META_KEY = 'caiza:sync';
const PUSH_DEBOUNCE_MS = 800;
const PULL_OVERLAP_MS = 5_000; // re-read a little to cover commits that landed out of order

export type SyncStatus = 'disabled' | 'signedOut' | 'noHousehold' | 'syncing' | 'synced' | 'offline';

interface SyncMeta {
  householdId: string;
  slot: PartnerId;
  inviteCode: string;
  snapshot: Snapshot;
  cursor: string | null; // latest server updated_at seen
  /** False right after joining, until this partner fills in their profile. Absent = done. */
  profileDone?: boolean;
}

interface SyncApi {
  status: SyncStatus;
  email: string | null;
  householdId: string | null;
  inviteCode: string | null;
  /** Which partner this phone's account is (p1 created the household, p2 joined). */
  mySlot: PartnerId | null;
  memberCount: number;
  lastSyncedAt: Date | null;
  /** Session and sync state finished loading from the phone (avoids flashing the welcome screen). */
  ready: boolean;
  /** Signed out, without household, or joined but profile still to fill: show onboarding. */
  needsOnboarding: boolean;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  /** Creates the household, seeding it with `seed` (the onboarding answers) or the local data. */
  createHousehold: (seed?: FinanceState) => Promise<void>;
  finishProfile: () => Promise<void>;
  joinHousehold: (code: string) => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SyncContext = createContext<SyncApi | null>(null);

export function useSync(): SyncApi {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside SyncProvider');
  return ctx;
}

/** Which partner this phone belongs to once in a household; null offline-only or outside the provider. */
export function useMySlot(): PartnerId | null {
  return useContext(SyncContext)?.mySlot ?? null;
}

type Row = { kind: ItemKind; id: string; data: object; deleted: boolean; updated_at: string };

const toItem = (r: Row): SyncItem => ({ kind: r.kind, id: r.id, data: r.data, deleted: r.deleted });

/** Spanish message for errors raised by our RPCs or Supabase Auth. */
export function syncErrorMessage(error: unknown): string {
  const msg = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error);
  if (msg.includes('invalid_code')) return 'Ese código no existe. Revisalo y probá de nuevo.';
  if (msg.includes('household_full')) return 'Ese hogar ya tiene a sus dos integrantes.';
  if (msg.includes('already_in_household')) return 'Tu cuenta ya está en un hogar.';
  if (msg.includes('confirm_required') || /email not confirmed/i.test(msg))
    return 'La cuenta quedó creada pero falta confirmar el mail. Revisá tu correo.';
  if (/invalid login credentials/i.test(msg)) return 'Mail o contraseña incorrectos.';
  if (/already registered|already exists/i.test(msg)) return 'Ese mail ya tiene cuenta: entrá con "Ya tengo cuenta".';
  if (/password/i.test(msg) && /(least|short|weak|characters)/i.test(msg)) return 'La contraseña tiene que tener al menos 6 caracteres.';
  if (/invalid.*email|email.*invalid/i.test(msg)) return 'Ese mail no parece válido.';
  if (/token.*(expired|invalid)|otp/i.test(msg)) return 'El código no es válido o venció. Pedí uno nuevo.';
  if (/rate limit|too many/i.test(msg)) return 'Demasiados intentos. Esperá unos minutos y probá de nuevo.';
  if (/network|fetch/i.test(msg)) return 'Sin conexión. Revisá internet y probá de nuevo.';
  return 'Algo salió mal. Probá de nuevo en un momento.';
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { state, ready } = useFinance();
  const { replaceData } = useFinanceActions();
  const [session, setSession] = useState<Session | null>(null);
  const [authLoaded, setAuthLoaded] = useState(!supabase);
  const [meta, setMeta] = useState<SyncMeta | null>(null);
  const [metaLoaded, setMetaLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [memberCount, setMemberCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Refs so async work always sees the latest values.
  const stateRef = useRef(state);
  const metaRef = useRef(meta);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);
  const pushing = useRef(false);

  const saveMeta = useCallback(async (next: SyncMeta | null) => {
    metaRef.current = next;
    setMeta(next);
    if (next) await AsyncStorage.setItem(META_KEY, JSON.stringify(next));
    else await AsyncStorage.removeItem(META_KEY);
  }, []);

  // ---- Load session + sync meta ----
  useEffect(() => {
    AsyncStorage.getItem(META_KEY)
      .then((raw) => raw && setMeta(JSON.parse(raw) as SyncMeta))
      .catch(() => {})
      .finally(() => setMetaLoaded(true));
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => {})
      .finally(() => setAuthLoaded(true));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // ---- Pull ----
  const pull = useCallback(async () => {
    const m = metaRef.current;
    if (!supabase || !m) return;
    const since = m.cursor ? new Date(new Date(m.cursor).getTime() - PULL_OVERLAP_MS).toISOString() : '1970-01-01T00:00:00Z';
    const rows: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('items')
        .select('kind,id,data,deleted,updated_at')
        .eq('household_id', m.householdId)
        .gt('updated_at', since)
        .order('updated_at', { ascending: true })
        .range(from, from + 999);
      if (error) throw error;
      rows.push(...((data ?? []) as Row[]));
      if (!data || data.length < 1000) break;
    }
    const current = metaRef.current;
    if (!current) return;
    if (rows.length > 0) {
      const applied = applyRemote(stateRef.current, current.snapshot, rows.map(toItem));
      if (applied.state !== stateRef.current) replaceData(applied.state);
      stateRef.current = applied.state;
      await saveMeta({ ...current, snapshot: applied.snapshot, cursor: rows[rows.length - 1].updated_at });
    }
    const { count } = await supabase
      .from('household_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('household_id', m.householdId);
    setMemberCount(count ?? 0);
  }, [replaceData, saveMeta]);

  // ---- Push ----
  const push = useCallback(async () => {
    const m = metaRef.current;
    if (!supabase || !m || pushing.current) return;
    const changes = diffForPush(stateRef.current, m.snapshot);
    if (changes.length === 0) return;
    pushing.current = true;
    try {
      const { error } = await supabase.from('items').upsert(
        changes.map((c) => ({ household_id: m.householdId, kind: c.kind, id: c.id, data: c.data, deleted: c.deleted })),
        { onConflict: 'household_id,kind,id' },
      );
      if (error) throw error;
      // Record exactly what was sent; edits made meanwhile stay pending for the next push.
      const snapshot = { ...(metaRef.current?.snapshot ?? m.snapshot) };
      for (const c of changes) {
        const key = itemKey(c.kind, c.id);
        if (c.deleted) delete snapshot[key];
        else snapshot[key] = canonicalJson(c.data);
      }
      await saveMeta({ ...(metaRef.current ?? m), snapshot });
    } finally {
      pushing.current = false;
    }
  }, [saveMeta]);

  const syncNow = useCallback(async () => {
    if (!supabase || !metaRef.current) return;
    setBusy(true);
    try {
      await pull();
      await push();
      setOffline(false);
      setLastSyncedAt(new Date());
    } catch {
      setOffline(true);
    } finally {
      setBusy(false);
    }
  }, [pull, push]);

  const householdId = meta?.householdId ?? null;
  const signedIn = !!session;

  // Initial sync + on every return to the foreground.
  useEffect(() => {
    if (!ready || !signedIn || !householdId) return;
    const first = setTimeout(syncNow, 0);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && syncNow());
    return () => {
      clearTimeout(first);
      sub.remove();
    };
  }, [ready, signedIn, householdId, syncNow]);

  // Push local edits shortly after they happen.
  useEffect(() => {
    if (!ready || !signedIn || !householdId) return;
    const t = setTimeout(() => {
      push()
        .then(() => {
          setOffline(false);
          setLastSyncedAt(new Date());
        })
        .catch(() => setOffline(true));
    }, PUSH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [state, ready, signedIn, householdId, push]);

  // Live changes from the other phone.
  useEffect(() => {
    if (!supabase || !signedIn || !householdId) return;
    const client = supabase;
    const channel: RealtimeChannel = client
      .channel(`items:${householdId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'items', filter: `household_id=eq.${householdId}` },
        (payload) => {
          const row = payload.new as Row | undefined;
          const m = metaRef.current;
          if (!row || !m) return;
          const applied = applyRemote(stateRef.current, m.snapshot, [toItem(row)]);
          stateRef.current = applied.state;
          replaceData(applied.state);
          saveMeta({ ...m, snapshot: applied.snapshot, cursor: row.updated_at > (m.cursor ?? '') ? row.updated_at : m.cursor });
          setLastSyncedAt(new Date());
        },
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [signedIn, householdId, replaceData, saveMeta]);

  // ---- Account & household ----
  /** Replaces local data with the household's (after a local backup) and starts syncing. */
  const adoptHousehold = useCallback(async (id: string, slot: PartnerId, inviteCode: string, profileDone: boolean) => {
    if (!supabase) return;
    const current = await AsyncStorage.getItem(STORAGE_KEY);
    if (current) await AsyncStorage.setItem(`${BACKUP_PREFIX}${new Date().toISOString()}`, current);
    const rows: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from('items')
        .select('kind,id,data,deleted,updated_at')
        .eq('household_id', id)
        .order('updated_at', { ascending: true })
        .range(from, from + 999);
      if (error) throw error;
      rows.push(...((data ?? []) as Row[]));
      if (!data || data.length < 1000) break;
    }
    const { state: next, snapshot } = stateFromRemote(stateRef.current, rows.map(toItem));
    stateRef.current = next;
    replaceData(next);
    await saveMeta({ householdId: id, slot, inviteCode, snapshot, cursor: rows.length ? rows[rows.length - 1].updated_at : null, profileDone });
  }, [replaceData, saveMeta]);

  const normalizeEmail = (email: string) => email.trim().toLowerCase();

  /** Returning user on a new phone: recover the household they already belong to. */
  const recoverHousehold = useCallback(async () => {
    if (!supabase) return;
    const { data: membership } = await supabase.from('household_members').select('household_id, partner_slot').maybeSingle();
    if (membership) {
      const { data: h } = await supabase.from('households').select('invite_code').eq('id', membership.household_id).single();
      await adoptHousehold(membership.household_id, membership.partner_slot as PartnerId, h?.invite_code ?? '', true);
    }
  }, [adoptHousehold]);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return;
    const { data, error } = await supabase.auth.signUp({ email: normalizeEmail(email), password });
    if (error) throw error;
    // With "Confirm email" on, Supabase creates the user but gives no session yet.
    if (!data.session) throw new Error('confirm_required');
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return;
    const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
    if (error) throw error;
    await recoverHousehold();
  }, [recoverHousehold]);

  // ---- Sign in from the email link (caiza://auth#access_token=…) ----
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const handle = async (url: string | null) => {
      const result = parseAuthRedirect(url);
      if (!result) return;
      if (result.kind === 'error') {
        Alert.alert('No pudimos conectarte', 'El link venció o ya se usó. Pedí uno nuevo desde Pareja → Ajustes.');
        return;
      }
      const { error } = await client.auth.setSession({ access_token: result.accessToken, refresh_token: result.refreshToken });
      if (error) {
        Alert.alert('No pudimos conectarte', syncErrorMessage(error));
        return;
      }
      await recoverHousehold().catch(() => {});
    };
    Linking.getInitialURL().then(handle).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => {
      handle(url).catch(() => {});
    });
    return () => sub.remove();
  }, [recoverHousehold]);

  const createHousehold = useCallback(async (seed?: FinanceState) => {
    if (!supabase) return;
    if (seed) {
      // Onboarding answers replace whatever was on the phone (e.g. sample data), after a backup.
      const current = await AsyncStorage.getItem(STORAGE_KEY);
      if (current) await AsyncStorage.setItem(`${BACKUP_PREFIX}${new Date().toISOString()}`, current);
      stateRef.current = seed;
      replaceData(seed);
    }
    const { data, error } = await supabase.rpc('create_household', { p_name: 'Nuestro hogar' });
    if (error) throw error;
    const h = data as { id: string; invite_code: string };
    // The creator's phone seeds the household: empty snapshot = push everything.
    await saveMeta({ householdId: h.id, slot: 'p1', inviteCode: h.invite_code, snapshot: {}, cursor: null });
    await push();
    setMemberCount(1);
    setLastSyncedAt(new Date());
  }, [push, replaceData, saveMeta]);

  const finishProfile = useCallback(async () => {
    const m = metaRef.current;
    if (m) await saveMeta({ ...m, profileDone: true });
  }, [saveMeta]);

  const joinHousehold = useCallback(async (code: string) => {
    if (!supabase) return;
    const { data, error } = await supabase.rpc('join_household', { p_code: code.trim().toUpperCase() });
    if (error) throw error;
    const h = data as { id: string; invite_code: string };
    await adoptHousehold(h.id, 'p2', h.invite_code, false);
    setMemberCount(2);
    setLastSyncedAt(new Date());
  }, [adoptHousehold]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    // Local data stays on the phone; only the link to the household is removed.
    await saveMeta(null);
  }, [saveMeta]);

  const status: SyncStatus = !supabase
    ? 'disabled'
    : !signedIn
      ? 'signedOut'
      : !householdId
        ? metaLoaded
          ? 'noHousehold'
          : 'syncing'
        : busy
          ? 'syncing'
          : offline
            ? 'offline'
            : 'synced';

  const loaded = authLoaded && metaLoaded;
  const needsOnboarding =
    !!supabase && loaded && (status === 'signedOut' || status === 'noHousehold' || meta?.profileDone === false);

  const api = useMemo<SyncApi>(
    () => ({
      status,
      email: session?.user.email ?? null,
      householdId,
      inviteCode: meta?.inviteCode ?? null,
      mySlot: meta?.slot ?? null,
      memberCount,
      lastSyncedAt,
      ready: loaded,
      needsOnboarding,
      signUp,
      signIn,
      createHousehold,
      finishProfile,
      joinHousehold,
      syncNow,
      signOut,
    }),
    [status, session, householdId, meta, memberCount, lastSyncedAt, loaded, needsOnboarding, signUp, signIn, createHousehold, finishProfile, joinHousehold, syncNow, signOut],
  );

  return <SyncContext.Provider value={api}>{children}</SyncContext.Provider>;
}
