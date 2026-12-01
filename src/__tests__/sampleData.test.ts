import { describe, expect, it } from '@jest/globals';
import { createSampleData, STATE_VERSION } from '../data/sampleData';
import { TODAY } from './fixtures';

describe('createSampleData', () => {
  const data = createSampleData(TODAY);

  it('has the current version and two partners', () => {
    expect(data.version).toBe(STATE_VERSION);
    expect(data.partners.map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('only references cards that exist', () => {
    const ids = new Set(data.cards.map((c) => c.id));
    for (const e of data.expenses) {
      if (e.paymentMethod === 'credito') expect(ids.has(e.cardId ?? '')).toBe(true);
    }
  });

  it('uses unique ids and valid amounts', () => {
    const ids = data.expenses.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of data.expenses) {
      expect(e.amount).toBeGreaterThan(0);
      expect(e.installments).toBeGreaterThanOrEqual(1);
    }
  });

  it('keeps non-annual items in the past', () => {
    for (const e of data.expenses.filter((x) => x.horizon !== 'anual')) {
      expect(new Date(e.date).getTime()).toBeLessThanOrEqual(new Date(TODAY).setHours(23, 59, 59, 999));
    }
  });
});
