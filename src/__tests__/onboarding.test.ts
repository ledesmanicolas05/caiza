import { describe, expect, it } from '@jest/globals';
import { normalizeState } from '../data/storage';
import { buildOnboardingState, OnboardingAnswers } from '../onboarding/buildState';
import { cardUsage, monthImpact } from '../utils/finance';

const now = new Date(2026, 11, 1, 10); // 1 Dec 2026
const answers: OnboardingAnswers = {
  me: { name: ' Nico ', avatar: '🐻', salary: 1_500_000 },
  partner: { name: 'Lu', avatar: '🦊', salary: 0 },
  cards: [{ id: 'k1', name: 'Visa Galicia', brand: 'visa', limit: 2_000_000, closingDay: 24, dueDay: 5 }],
  debts: [
    { id: 'd1', description: 'Heladera', monthly: 100_000, total: 12, remaining: 4, cardId: 'k1' },
    { id: 'd2', description: 'Préstamo', monthly: 50_000, total: 10, remaining: 3 },
  ],
  fixed: [{ id: 'f1', description: 'Alquiler', amount: 600_000, category: 'hogar' }],
};

describe('buildOnboardingState', () => {
  const state = buildOnboardingState(answers, now);

  it('starts from the answers only, with no sample data', () => {
    expect(state.partners.map((p) => p.name)).toEqual(['Nico', 'Lu']);
    expect(state.incomes).toEqual([expect.objectContaining({ partnerId: 'p1', amount: 1_500_000, type: 'sueldo' })]);
    expect(state.cards.map((c) => c.id)).toEqual(['k1']);
    expect(state.goals).toEqual([]);
    expect(state.expenses.map((e) => e.id).sort()).toEqual(['d1', 'd2', 'f1']);
  });

  it('is valid stored data', () => {
    expect(normalizeState(state)?.repaired).toBe(0);
  });

  it('charges a card debt only for its remaining installments', () => {
    const d1 = state.expenses.find((e) => e.id === 'd1')!;
    expect(monthImpact(d1, now)).toBe(100_000);
    expect(monthImpact(d1, new Date(2027, 2, 15))).toBe(100_000); // 4th remaining month
    expect(monthImpact(d1, new Date(2027, 3, 15))).toBe(0);
    expect(cardUsage(state, state.cards[0], now).used).toBeGreaterThan(0);
  });

  it('turns a loan into a fixed payment that ends with its last installment', () => {
    const d2 = state.expenses.find((e) => e.id === 'd2')!;
    expect(d2.fixed).toBe(true);
    expect(monthImpact(d2, new Date(2027, 1, 10))).toBe(50_000);
    expect(monthImpact(d2, new Date(2027, 2, 10))).toBe(0);
  });

  it('falls back to friendly names when left blank', () => {
    const blank = buildOnboardingState({ ...answers, me: { name: '', avatar: '🐻', salary: 0 }, partner: { name: ' ', avatar: '🦊', salary: 0 } }, now);
    expect(blank.partners.map((p) => p.name)).toEqual(['Yo', 'Mi pareja']);
    expect(blank.incomes).toEqual([]);
  });
});
