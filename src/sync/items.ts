import { normalizeState } from '../data/storage';
import type { AppState, Contribution, Goal } from '../types';

/*
 * Pure conversion between the app state and the rows stored in Supabase `public.items`.
 * One row per record, so two phones editing different things never overwrite each other.
 * Sync bookkeeping uses a "snapshot": the JSON of each record as last agreed with the server.
 */

export type ItemKind = 'partner' | 'income' | 'expense' | 'card' | 'goal' | 'contribution';

export interface SyncItem {
  kind: ItemKind;
  id: string;
  data: object;
  deleted: boolean;
}

/** key -> JSON of the record as last synced with the server. */
export type Snapshot = Record<string, string>;

export const itemKey = (kind: ItemKind, id: string) => `${kind}:${id}`;

/** JSON with sorted keys, so the same record always serializes the same way. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Record<string, unknown>)[k]]))
      : v,
  );
}

type Row = Record<string, unknown>;

export function stateToItems(state: AppState): Map<string, SyncItem> {
  const items = new Map<string, SyncItem>();
  const put = (kind: ItemKind, id: string, data: object) =>
    items.set(itemKey(kind, id), { kind, id, data: data as Row, deleted: false });

  state.partners.forEach((p) => put('partner', p.id, p));
  state.incomes.forEach((i) => put('income', i.id, i));
  state.expenses.forEach((e) => put('expense', e.id, e));
  state.cards.forEach((c) => put('card', c.id, c));
  state.goals.forEach(({ contributions, ...goal }) => {
    put('goal', goal.id, goal);
    contributions.forEach((c) => put('contribution', c.id, { ...c, goalId: goal.id }));
  });
  return items;
}

export function snapshotOf(items: Map<string, SyncItem>): Snapshot {
  const snap: Snapshot = {};
  items.forEach((item, key) => {
    snap[key] = canonicalJson(item.data);
  });
  return snap;
}

/** Records created/edited locally since the last sync, plus local deletions. */
export function diffForPush(state: AppState, snapshot: Snapshot): SyncItem[] {
  const items = stateToItems(state);
  const out: SyncItem[] = [];
  items.forEach((item, key) => {
    if (snapshot[key] !== canonicalJson(item.data)) out.push(item);
  });
  for (const key of Object.keys(snapshot)) {
    if (items.has(key)) continue;
    const [kind, ...rest] = key.split(':');
    if (kind === 'partner') continue; // partners can't be deleted
    out.push({ kind: kind as ItemKind, id: rest.join(':'), data: {}, deleted: true });
  }
  return out;
}

/** Rebuilds the app state from items, keeping device-only fields (view mode, version). */
export function itemsToState(base: AppState, items: Map<string, SyncItem>): AppState {
  const of = (kind: ItemKind) => [...items.values()].filter((i) => i.kind === kind).map((i) => i.data);
  const contributions = of('contribution') as unknown as (Contribution & { goalId: string })[];
  const goals = (of('goal') as unknown as Omit<Goal, 'contributions'>[]).map((g) => ({
    ...g,
    contributions: contributions.filter((c) => c.goalId === g.id).map(({ goalId: _goalId, ...c }) => c),
  }));
  const partners = (['p1', 'p2'] as const).map((id) => items.get(itemKey('partner', id))?.data ?? base.partners.find((p) => p.id === id));
  const candidate = {
    version: base.version,
    viewMode: base.viewMode,
    partners,
    incomes: of('income'),
    expenses: of('expense'),
    cards: of('card'),
    goals,
  };
  // Remote data is untrusted: normalize (repairs/drops invalid records) before using it.
  return normalizeState(candidate)?.state ?? base;
}

/**
 * Applies rows that came from the server. A record with a local edit not yet pushed
 * (local JSON differs from the snapshot) is left alone: the pending push will win.
 */
export function applyRemote(
  state: AppState,
  snapshot: Snapshot,
  rows: SyncItem[],
): { state: AppState; snapshot: Snapshot } {
  const items = stateToItems(state);
  const next: Snapshot = { ...snapshot };
  for (const row of rows) {
    const key = itemKey(row.kind, row.id);
    const local = items.get(key);
    const localJson = local ? canonicalJson(local.data) : undefined;
    const pendingLocalEdit = localJson !== snapshot[key] && !(localJson === undefined && snapshot[key] === undefined);
    if (pendingLocalEdit) continue;
    if (row.deleted) {
      items.delete(key);
      delete next[key];
    } else {
      items.set(key, { kind: row.kind, id: row.id, data: row.data, deleted: false });
      next[key] = canonicalJson(row.data);
    }
  }
  const rebuilt = itemsToState(state, items);
  // Snapshot what the app actually kept: normalization may repair or drop remote records.
  const kept = stateToItems(rebuilt);
  for (const key of Object.keys(next)) {
    if (!kept.has(key)) delete next[key];
  }
  for (const row of rows) {
    const key = itemKey(row.kind, row.id);
    const item = kept.get(key);
    if (item && next[key] !== undefined) next[key] = canonicalJson(item.data);
  }
  return { state: rebuilt, snapshot: next };
}

/**
 * Replaces all local records with the household's (used when joining an existing household).
 * Device-only settings survive; the returned snapshot marks everything as in sync.
 */
export function stateFromRemote(base: AppState, rows: SyncItem[]): { state: AppState; snapshot: Snapshot } {
  const items = new Map<string, SyncItem>();
  for (const row of rows) {
    if (!row.deleted) items.set(itemKey(row.kind, row.id), row);
  }
  const state = itemsToState(base, items);
  return { state, snapshot: snapshotOf(stateToItems(state)) };
}
