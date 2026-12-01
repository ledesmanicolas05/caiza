import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { KaisaAvatar } from '../components/KaisaAvatar';
import { PrimaryButton } from '../components/ui';
import { colors, spacing, type } from '../theme';

export const PREFS_KEY = 'caiza:prefs';
/** Short trips out of the app (a notification, the camera) don't lock it again. */
export const LOCK_GRACE_MS = 30_000;

/** Whether returning to the app should ask for the fingerprint / PIN again. */
export function shouldLock(enabled: boolean, backgroundedAt: number | null, now: number, graceMs = LOCK_GRACE_MS): boolean {
  return enabled && backgroundedAt !== null && now - backgroundedAt >= graceMs;
}

/** The device has a fingerprint, face or at least a screen lock (PIN/pattern) we can rely on. */
export async function deviceCanLock(): Promise<boolean> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return level !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

export async function authenticate(promptMessage: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancelar',
      disableDeviceFallback: false, // allow the phone PIN/pattern if the fingerprint fails
    });
    return result.success;
  } catch {
    return false;
  }
}

interface AppLockApi {
  enabled: boolean;
  /** Turns the lock on (after a successful check) or off. Resolves to the final state. */
  setEnabled: (on: boolean) => Promise<boolean>;
}

const AppLockContext = createContext<AppLockApi | null>(null);

export function useAppLock(): AppLockApi {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used inside AppLockProvider');
  return ctx;
}

/** Optional fingerprint / PIN lock: on launch and after LOCK_GRACE_MS in the background. */
export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [locked, setLocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const prompting = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    const ok = await authenticate('Desbloqueá Caiza');
    prompting.current = false;
    if (ok) setLocked(false);
  }, []);

  /** Shows the lock screen and asks for the fingerprint / PIN right away. */
  const lock = useCallback(() => {
    setLocked(true);
    unlock();
  }, [unlock]);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        const on = !!(raw && JSON.parse(raw).appLock === true);
        setEnabledState(on);
        if (on) lock();
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [lock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') backgroundedAt.current = Date.now();
      if (next === 'active') {
        if (shouldLock(enabled, backgroundedAt.current, Date.now())) lock();
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, [enabled, lock]);

  const setEnabled = useCallback(async (on: boolean) => {
    if (on) {
      if (!(await deviceCanLock())) return false;
      if (!(await authenticate('Confirmá para activar el bloqueo'))) return false;
    }
    setEnabledState(on);
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ appLock: on })).catch(() => {});
    return on;
  }, []);

  const api = useMemo(() => ({ enabled, setEnabled }), [enabled, setEnabled]);

  return (
    <AppLockContext.Provider value={api}>
      {children}
      {loaded && locked && (
        <View style={[StyleSheet.absoluteFill, styles.lock]} accessibilityViewIsModal>
          <KaisaAvatar mood="neutral" size={120} />
          <Text style={[type.title, styles.title]}>Caiza está bloqueada</Text>
          <Text style={[type.small, styles.text]}>Usá tu huella o el PIN del teléfono para ver sus finanzas.</Text>
          <PrimaryButton label="Desbloquear" tone="green" onPress={unlock} style={styles.button} />
        </View>
      )}
    </AppLockContext.Provider>
  );
}

const styles = StyleSheet.create({
  lock: { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  title: { marginTop: spacing.lg },
  text: { marginTop: spacing.sm, textAlign: 'center' },
  button: { marginTop: spacing.xl, alignSelf: 'stretch' },
});
