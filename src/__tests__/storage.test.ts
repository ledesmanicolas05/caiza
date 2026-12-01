import { describe, expect, it } from '@jest/globals';
import { createSampleData, STATE_VERSION } from '../data/sampleData';
import { BACKUP_PREFIX, KeyValueStore, loadState, normalizeState, parseStoredState, STORAGE_KEY } from '../data/storage';
import { TODAY } from './fixtures';

/** In-memory stand-in for AsyncStorage. */
function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: async (k) => (k in data ? data[k] : null),
    setItem: async (k, v) => {
      data[k] = v;
    },
  };
}

const valid = () => createSampleData(TODAY);

describe('parseStoredState', () => {
  it('returns empty when nothing was saved yet', () => {
    expect(parseStoredState(null)).toEqual({ status: 'empty' });
  });

  it('loads a valid current-version state untouched', () => {
    const state = valid();
    const r = parseStoredState(JSON.stringify(state));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.state).toEqual(state);
      expect(r.repaired).toBe(0);
    }
  });

  it('flags corrupt JSON instead of throwing', () => {
    expect(parseStoredState('{not json')).toEqual({ status: 'failed', reason: 'corrupt' });
  });

  it('refuses data saved by a newer app version', () => {
    const r = parseStoredState(JSON.stringify({ ...valid(), version: STATE_VERSION + 1 }));
    expect(r).toEqual({ status: 'failed', reason: 'newer' });
  });

  it('refuses data without a usable version', () => {
    const { version: _omit, ...noVersion } = valid();
    expect(parseStoredState(JSON.stringify(noVersion))).toEqual({ status: 'failed', reason: 'invalid' });
  });

  it('runs migrations step by step up to the current version', () => {
    const v1 = { ...valid(), version: 1 };
    const migrations = {
      1: (s: Record<string, unknown>) => ({ ...s, version: 2, step1: true }),
      2: (s: Record<string, unknown>) => ({ ...s, version: 3, step2: true }),
    };
    const r = parseStoredState(JSON.stringify(v1), { migrations, currentVersion: 3 });
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.state.version).toBe(3);
      expect(r.migratedFrom).toBe(1);
    }
  });

  it('fails when a migration step is missing', () => {
    const r = parseStoredState(JSON.stringify({ ...valid(), version: 1 }), { migrations: {}, currentVersion: 2 });
    expect(r).toEqual({ status: 'failed', reason: 'invalid' });
  });

  it('fails when a migration throws', () => {
    const migrations = {
      1: () => {
        throw new Error('boom');
      },
    };
    const r = parseStoredState(JSON.stringify({ ...valid(), version: 1 }), { migrations, currentVersion: 2 });
    expect(r).toEqual({ status: 'failed', reason: 'invalid' });
  });
});

describe('normalizeState', () => {
  it('rejects data without the two partners', () => {
    expect(normalizeState({ ...valid(), partners: [] })).toBeNull();
    expect(normalizeState('nope')).toBeNull();
  });

  it('fills missing lists and fixes an invalid view mode', () => {
    const { incomes: _i, goals: _g, ...rest } = valid();
    const r = normalizeState({ ...rest, viewMode: 'otro' });
    expect(r?.state.incomes).toEqual([]);
    expect(r?.state.goals).toEqual([]);
    expect(r?.state.viewMode).toBe('pareja');
    expect(r?.repaired).toBeGreaterThan(0);
  });

  it('repairs expense fields and drops unusable expenses', () => {
    const base = valid();
    const good = base.expenses[0];
    const r = normalizeState({
      ...base,
      expenses: [
        good,
        { ...good, id: 'x1', isHormiga: undefined, fixed: 'yes', installments: 0, split: '??', category: 'zzz' },
        { ...good, id: 'x2', amount: -5 },
        { ...good, id: 'x3', date: 'not a date' },
        { ...good, id: 'x4', paymentMethod: 'credito', cardId: 'missing-card', installments: 6 },
      ],
    });
    expect(r).not.toBeNull();
    const ids = r!.state.expenses.map((e) => e.id);
    expect(ids).toEqual([good.id, 'x1', 'x4']);
    const x1 = r!.state.expenses[1];
    expect(x1.isHormiga).toBe(false);
    expect(x1.fixed).toBe(false);
    expect(x1.installments).toBe(1);
    expect(x1.split).toBe('mitad');
    expect(x1.category).toBe('otros');
    const x4 = r!.state.expenses[2];
    expect(x4.paymentMethod).toBe('debito'); // card no longer exists
    expect(x4.cardId).toBeUndefined();
    expect(x4.installments).toBe(1);
    expect(r!.repaired).toBeGreaterThanOrEqual(4);
  });

  it('drops cards, incomes and contributions with invalid amounts', () => {
    const base = valid();
    const r = normalizeState({
      ...base,
      cards: [...base.cards, { ...base.cards[0], id: 'bad', limit: 'x' }],
      incomes: [...base.incomes, { ...base.incomes[0], id: 'bad', amount: NaN }],
      goals: [{ ...base.goals[0], contributions: [{ id: 'c', partnerId: 'p1', amount: -1, date: base.goals[0].contributions[0].date }] }],
    });
    expect(r!.state.cards.map((c) => c.id)).not.toContain('bad');
    expect(r!.state.incomes.map((i) => i.id)).not.toContain('bad');
    expect(r!.state.goals[0].contributions).toEqual([]);
  });
});

describe('loadState', () => {
  it('loads saved data', async () => {
    const state = valid();
    const store = memoryStore({ [STORAGE_KEY]: JSON.stringify(state) });
    const r = await loadState(store, TODAY);
    expect(r.status).toBe('ok');
  });

  it('backs up unreadable data before anything can overwrite it', async () => {
    const store = memoryStore({ [STORAGE_KEY]: '{broken' });
    const r = await loadState(store, TODAY);
    expect(r.status).toBe('failed');
    expect(r.backupKey).toBe(`${BACKUP_PREFIX}${TODAY.toISOString()}`);
    expect(store.data[r.backupKey!]).toBe('{broken');
    expect(store.data[STORAGE_KEY]).toBe('{broken'); // original untouched
  });

  it('survives a storage read error', async () => {
    const store: KeyValueStore = {
      getItem: async () => {
        throw new Error('disk');
      },
      setItem: async () => {},
    };
    await expect(loadState(store, TODAY)).resolves.toEqual({ status: 'failed', reason: 'unreadable' });
  });
});
