import { describe, expect, it } from '@jest/globals';
import { createSampleData } from '../data/sampleData';
import { diagnose, kaisaAnswer } from '../utils/kaisa';
import { at, expense, makeState, TODAY } from './fixtures';

const healthyGoal = {
  id: 'g',
  name: 'Fondo',
  emoji: '🛟',
  target: 1_000_000,
  isEmergencyFund: true,
  contributions: [{ id: 'c', partnerId: 'p1' as const, amount: 1_000_000, date: at(2026, 9, 1) }],
};

describe('diagnose', () => {
  it('celebrates a healthy household that saves a lot', () => {
    const d = diagnose(makeState({ goals: [healthyGoal] }), TODAY);
    expect(d.score).toBe(100);
    expect(d.mood).toBe('saving');
    expect(d.insights.some((i) => i.kind === 'demas')).toBe(false);
  });

  it('flags a credit card above 60% as "de más"', () => {
    const state = makeState({
      goals: [healthyGoal],
      expenses: [expense({ amount: 900_000, date: at(2026, 10, 12), paymentMethod: 'credito', cardId: 'visa', installments: 12 })],
    });
    const d = diagnose(state, TODAY);
    const card = d.insights.find((i) => i.id === 'card-visa');
    expect(card?.kind).toBe('demas');
    expect(card?.title).toContain('75%');
  });

  it('points out a missing emergency fund as "de menos"', () => {
    const d = diagnose(makeState({ expenses: [expense({ amount: 50_000, date: at(2026, 10, 5) })] }), TODAY);
    expect(d.insights.find((i) => i.id === 'emergency')?.kind).toBe('demenos');
  });

  it('panics when spending exceeds income', () => {
    const state = makeState({
      expenses: [
        expense({ amount: 600_000, date: at(2026, 10, 5) }),
        expense({ amount: 1_100_000, date: at(2026, 10, 12), paymentMethod: 'credito', cardId: 'visa' }),
      ],
    });
    const d = diagnose(state, TODAY);
    expect(d.score).toBeLessThan(25);
    expect(d.mood).toBe('panic');
    expect(d.insights.find((i) => i.id === 'deficit')?.kind).toBe('demas');
  });

  it('does not report a deficit while money is left', () => {
    const d = diagnose(makeState({ goals: [healthyGoal], expenses: [expense({ amount: 50_000, date: at(2026, 10, 5) })] }), TODAY);
    expect(d.insights.some((i) => i.id === 'deficit')).toBe(false);
  });

  it('keeps the score between 0 and 100 on the sample data', () => {
    const d = diagnose(createSampleData(TODAY), TODAY);
    expect(d.score).toBeGreaterThanOrEqual(0);
    expect(d.score).toBeLessThanOrEqual(100);
    expect(d.headline.length).toBeGreaterThan(0);
  });
});

describe('kaisaAnswer routing', () => {
  const state = makeState({ goals: [healthyGoal] });

  it('answers card questions with each card', () => {
    expect(kaisaAnswer(state, '¿Podemos tarjetear algo más?')).toContain('Visa Test');
  });

  it('answers about gastos hormiga', () => {
    expect(kaisaAnswer(state, 'Gastos hormiga')).toMatch(/hormiga/i);
  });

  it('answers the monthly overview', () => {
    expect(kaisaAnswer(state, '¿Cómo venimos este mes?')).toContain('Este mes entran $400.000');
  });

  it('falls back politely on unknown questions', () => {
    expect(kaisaAnswer(state, 'xyz')).toContain('no lo entendí');
  });
});
