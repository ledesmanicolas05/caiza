import { describe, expect, it } from '@jest/globals';
import { createSampleData, STATE_VERSION } from '../data/sampleData';
import { normalizeState, parseStoredState } from '../data/storage';
import type { Income } from '../types';
import {
  cardUsage,
  householdIncome,
  incomeAppliesTo,
  incomeRatio,
  isActiveFixed,
  monthCalendar,
  monthImpact,
  monthKey,
  monthSummary,
  partnerIncome,
} from '../utils/finance';
import { at, CARD, expense, makeState, TODAY } from './fixtures';

const OCT = new Date(2026, 9, 15);
const NOV = new Date(2026, 10, 15);
const DEC = new Date(2026, 11, 15);

describe('A4 — fixed expenses with an end date', () => {
  const rent = expense({ amount: 500, date: at(2026, 5, 1), horizon: 'mensual', fixed: true, endDate: at(2026, 9, 31) });

  it('stops counting after its last month', () => {
    expect(monthImpact(rent, OCT)).toBe(500); // last month included
    expect(monthImpact(rent, NOV)).toBe(0);
    expect(monthImpact(rent, DEC)).toBe(0);
  });

  it('keeps counting with no end date', () => {
    const open = { ...rent, endDate: undefined };
    expect(monthImpact(open, DEC)).toBe(500);
  });

  it('tells whether a fixed bill is still active in a month', () => {
    expect(isActiveFixed(rent, OCT)).toBe(true);
    expect(isActiveFixed(rent, NOV)).toBe(false);
    expect(isActiveFixed(expense({ amount: 1 }), NOV)).toBe(false); // not fixed
  });

  it('frees the card limit once a subscription is cancelled', () => {
    const sub = expense({
      amount: 50,
      date: at(2025, 0, 1),
      paymentMethod: 'credito',
      cardId: 'visa',
      fixed: true,
      horizon: 'mensual',
      endDate: at(2026, 9, 31),
    });
    const u = cardUsage(makeState({ expenses: [sub] }), CARD, TODAY);
    expect(u.used).toBe(0);
    expect(u.items).toHaveLength(0);
  });

  it('is left out of the calendar after it ends', () => {
    const cal = monthCalendar(makeState({ expenses: [rent] }), 'pareja', 2026, 10, true, TODAY);
    expect(cal.days.size).toBe(0);
    const oct = monthCalendar(makeState({ expenses: [rent] }), 'pareja', 2026, 9, true, TODAY);
    expect(oct.days.get(1)?.total).toBe(500);
  });
});

describe('A5 — incomes tied to a month', () => {
  const salary: Income = { id: 's', partnerId: 'p1', label: 'Sueldo', amount: 300_000, type: 'sueldo' };
  const bonus: Income = { id: 'b', partnerId: 'p1', label: 'Bono', amount: 100_000, type: 'bono', month: '2026-11' };
  const p2: Income = { id: 'p2s', partnerId: 'p2', label: 'Sueldo', amount: 100_000, type: 'sueldo' };
  const state = makeState({ incomes: [salary, bonus, p2] });

  it('formats month keys as YYYY-MM', () => {
    expect(monthKey(NOV)).toBe('2026-11');
    expect(monthKey(new Date(2027, 0, 3))).toBe('2027-01');
  });

  it('counts recurring incomes every month and one-off incomes only in their month', () => {
    expect(incomeAppliesTo(salary, DEC)).toBe(true);
    expect(incomeAppliesTo(bonus, NOV)).toBe(true);
    expect(incomeAppliesTo(bonus, DEC)).toBe(false);
  });

  it('adds a one-off bonus only to its month', () => {
    expect(householdIncome(state, NOV)).toBe(500_000);
    expect(householdIncome(state, DEC)).toBe(400_000);
    expect(partnerIncome(state, 'p1', DEC)).toBe(300_000);
  });

  it('uses that month income for the proportional split', () => {
    expect(incomeRatio(state, NOV).p1).toBeCloseTo(0.8);
    expect(incomeRatio(state, NOV).p2).toBeCloseTo(0.2);
    expect(incomeRatio(state, DEC)).toEqual({ p1: 0.75, p2: 0.25 });
  });

  it('feeds the month summary', () => {
    expect(monthSummary(state, 'pareja', NOV).income).toBe(500_000);
    expect(monthSummary(state, 'pareja', DEC).income).toBe(400_000);
  });
});

describe('A4/A5 — storage', () => {
  it('migrates v1 data to the current version without changing numbers', () => {
    // v1 data never had per-month incomes.
    const sample = createSampleData(TODAY);
    const v1 = { ...sample, version: 1, incomes: sample.incomes.map(({ month: _m, ...income }) => income) };
    const r = parseStoredState(JSON.stringify(v1));
    expect(r.status).toBe('ok');
    if (r.status === 'ok') {
      expect(r.state.version).toBe(STATE_VERSION);
      expect(r.migratedFrom).toBe(1);
      expect(r.state.incomes.every((i) => i.month === undefined)).toBe(true);
    }
  });

  it('keeps valid end dates and months, drops broken ones', () => {
    const base = createSampleData(TODAY);
    const fixed = base.expenses.find((e) => e.fixed)!;
    const r = normalizeState({
      ...base,
      expenses: [
        { ...fixed, id: 'ok', endDate: at(2026, 9, 31) },
        { ...fixed, id: 'bad', endDate: 'whenever' },
      ],
      incomes: [
        { ...base.incomes[0], id: 'm-ok', month: '2026-11' },
        { ...base.incomes[0], id: 'm-bad', month: 'noviembre' },
      ],
    });
    expect(r!.state.expenses.find((e) => e.id === 'ok')?.endDate).toBe(at(2026, 9, 31));
    expect(r!.state.expenses.find((e) => e.id === 'bad')?.endDate).toBeUndefined();
    expect(r!.state.incomes.find((i) => i.id === 'm-ok')?.month).toBe('2026-11');
    expect(r!.state.incomes.find((i) => i.id === 'm-bad')?.month).toBeUndefined();
    expect(r!.repaired).toBeGreaterThanOrEqual(2);
  });
});
