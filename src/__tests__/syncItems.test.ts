import { describe, expect, it } from '@jest/globals';
import { applyRemote, diffForPush, itemKey, snapshotOf, stateFromRemote, stateToItems } from '../sync/items';
import type { Goal } from '../types';
import { at, expense, makeState } from './fixtures';

const goal: Goal = {
  id: 'g1',
  name: 'Viaje',
  emoji: '✈️',
  target: 1000,
  contributions: [{ id: 'c1', partnerId: 'p1', amount: 100, date: at(2026, 10, 1) }],
};

describe('stateToItems', () => {
  it('turns every record into its own item, with contributions split from goals', () => {
    const state = makeState({ expenses: [expense({ id: 'e1', amount: 5 })], goals: [goal] });
    const items = stateToItems(state);
    expect(items.get(itemKey('expense', 'e1'))?.data).toEqual(expect.objectContaining({ amount: 5 }));
    expect(items.get(itemKey('partner', 'p1'))?.data).toEqual(expect.objectContaining({ name: 'Él' }));
    expect(items.get(itemKey('card', 'visa'))).toBeDefined();
    expect(items.get(itemKey('income', 'i1'))).toBeDefined();
    expect(items.get(itemKey('goal', 'g1'))?.data).not.toHaveProperty('contributions');
    expect(items.get(itemKey('contribution', 'c1'))?.data).toEqual(expect.objectContaining({ goalId: 'g1', amount: 100 }));
  });
});

describe('diffForPush', () => {
  it('sends everything on the first sync', () => {
    const state = makeState({ expenses: [expense({ id: 'e1', amount: 5 })] });
    const push = diffForPush(state, {});
    expect(push.map((p) => itemKey(p.kind, p.id)).sort()).toEqual([...stateToItems(state).keys()].sort());
    expect(push.every((p) => !p.deleted)).toBe(true);
  });

  it('sends only what changed since the last sync, plus deletions', () => {
    const before = makeState({ expenses: [expense({ id: 'e1', amount: 5 }), expense({ id: 'e2', amount: 7 })] });
    const snapshot = snapshotOf(stateToItems(before));
    const after = { ...before, expenses: [{ ...before.expenses[0], amount: 6 }] }; // e1 edited, e2 removed
    const push = diffForPush(after, snapshot);
    expect(push).toHaveLength(2);
    expect(push.find((p) => p.id === 'e1')).toEqual(expect.objectContaining({ deleted: false, data: expect.objectContaining({ amount: 6 }) }));
    expect(push.find((p) => p.id === 'e2')).toEqual(expect.objectContaining({ deleted: true }));
  });

  it('sends nothing when in sync', () => {
    const state = makeState({ goals: [goal] });
    expect(diffForPush(state, snapshotOf(stateToItems(state)))).toEqual([]);
  });
});

describe('applyRemote', () => {
  const base = makeState({ expenses: [expense({ id: 'e1', amount: 5 })], goals: [goal] });
  const synced = snapshotOf(stateToItems(base));

  it('adds and updates records from the other phone', () => {
    const remoteExpense = expense({ id: 'e9', amount: 99, description: 'Del otro celu' });
    const { state, snapshot } = applyRemote(base, synced, [
      { kind: 'expense', id: 'e9', data: remoteExpense, deleted: false },
      { kind: 'expense', id: 'e1', data: { ...base.expenses[0], amount: 50 }, deleted: false },
    ]);
    expect(state.expenses.find((e) => e.id === 'e9')?.description).toBe('Del otro celu');
    expect(state.expenses.find((e) => e.id === 'e1')?.amount).toBe(50);
    // Now in sync: nothing to push back.
    expect(diffForPush(state, snapshot)).toEqual([]);
  });

  it('removes records deleted on the other phone', () => {
    const { state } = applyRemote(base, synced, [{ kind: 'expense', id: 'e1', data: {}, deleted: true }]);
    expect(state.expenses).toHaveLength(0);
  });

  it('rebuilds goal contributions, including a new one from the other partner', () => {
    const { state } = applyRemote(base, synced, [
      { kind: 'contribution', id: 'c2', data: { id: 'c2', goalId: 'g1', partnerId: 'p2', amount: 50, date: at(2026, 10, 2) }, deleted: false },
    ]);
    expect(state.goals[0].contributions.map((c) => c.id).sort()).toEqual(['c1', 'c2']);
  });

  it('keeps a local edit that has not been pushed yet', () => {
    const edited = { ...base, expenses: [{ ...base.expenses[0], amount: 7 }] }; // pending local change
    const { state } = applyRemote(edited, synced, [
      { kind: 'expense', id: 'e1', data: { ...base.expenses[0], amount: 50 }, deleted: false },
    ]);
    expect(state.expenses[0].amount).toBe(7);
    expect(diffForPush(state, synced)).toHaveLength(1); // still to be pushed
  });

  it('ignores invalid remote data instead of corrupting the state', () => {
    const { state } = applyRemote(base, synced, [{ kind: 'expense', id: 'bad', data: { amount: -1 }, deleted: false }]);
    expect(state.expenses.map((e) => e.id)).toEqual(['e1']);
  });

  it('keeps device-only settings like the view mode', () => {
    const local = { ...base, viewMode: 'p2' as const };
    const { state } = applyRemote(local, snapshotOf(stateToItems(local)), []);
    expect(state.viewMode).toBe('p2');
  });
});

describe('stateFromRemote', () => {
  it('replaces local records with the household ones and is in sync afterwards', () => {
    const local = makeState({ expenses: [expense({ id: 'local-only', amount: 1 })], viewMode: 'p2' });
    const remote = makeState({ expenses: [expense({ id: 'shared', amount: 2 })] });
    const rows = [...stateToItems(remote).values()];
    rows.push({ kind: 'expense', id: 'gone', data: {}, deleted: true });
    const { state, snapshot } = stateFromRemote(local, rows);
    expect(state.expenses.map((e) => e.id)).toEqual(['shared']);
    expect(state.viewMode).toBe('p2');
    expect(diffForPush(state, snapshot)).toEqual([]);
  });
});
