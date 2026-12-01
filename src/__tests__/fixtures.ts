import type { AppState, CreditCard, Expense } from '../types';

/** Fixed "now" for deterministic tests: 15 Nov 2026, 12:00 local time. */
export const TODAY = new Date(2026, 10, 15, 12, 0, 0);

/** Local-time ISO string for a given date (month is 0-based like Date). */
export function at(year: number, month: number, day: number, hour = 12): string {
  return new Date(year, month, day, hour).toISOString();
}

export const CARD: CreditCard = {
  id: 'visa',
  name: 'Visa Test',
  brand: 'visa',
  limit: 1_200_000,
  closingDay: 20,
  dueDay: 5,
  color: '#000',
  ownerId: 'p1',
  lastDigits: '1234',
};

let seq = 0;
export function expense(data: Partial<Expense> & Pick<Expense, 'amount'>): Expense {
  return {
    id: `e${++seq}`,
    description: 'Gasto',
    category: 'otros',
    date: at(2026, 10, 10),
    horizon: 'diario',
    paymentMethod: 'debito',
    installments: 1,
    paidBy: 'p1',
    split: 'mitad',
    isHormiga: false,
    fixed: false,
    ...data,
  };
}

/** Household where p1 earns 75% and p2 25% of a $400.000 income. */
export function makeState(overrides: Partial<AppState> = {}): AppState {
  return {
    version: 1,
    viewMode: 'pareja',
    partners: [
      { id: 'p1', name: 'Él', avatar: '🐻', color: '#60A5FA' },
      { id: 'p2', name: 'Ella', avatar: '🦊', color: '#F472B6' },
    ],
    incomes: [
      { id: 'i1', partnerId: 'p1', label: 'Sueldo', amount: 300_000, type: 'sueldo' },
      { id: 'i2', partnerId: 'p2', label: 'Sueldo', amount: 100_000, type: 'sueldo' },
    ],
    expenses: [],
    cards: [CARD],
    goals: [],
    ...overrides,
  };
}
