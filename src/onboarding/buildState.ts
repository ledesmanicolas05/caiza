import { STATE_VERSION } from '../data/sampleData';
import type { AppState, CardBrand, CategoryId, CreditCard, Expense, Income } from '../types';
import { CARD_COLORS, PARTNER_COLORS } from '../utils/categories';

export interface CardAnswer {
  id: string;
  name: string;
  brand: CardBrand;
  limit: number;
  closingDay: number;
  dueDay: number;
}

/** An installment plan or loan already running: `remaining` of `total` monthly payments left. */
export interface DebtAnswer {
  id: string;
  description: string;
  monthly: number;
  total: number;
  remaining: number;
  /** Card it is charged to; absent = a loan paid by debit/transfer. */
  cardId?: string;
}

export interface FixedAnswer {
  id: string;
  description: string;
  amount: number;
  category: CategoryId;
}

export interface OnboardingAnswers {
  me: { name: string; avatar: string; salary: number };
  partner: { name: string; avatar: string; salary: number };
  cards: CardAnswer[];
  debts: DebtAnswer[];
  fixed: FixedAnswer[];
}

const firstOfMonth = (now: Date, offset: number) => new Date(now.getFullYear(), now.getMonth() + offset, 1, 12).toISOString();

/**
 * Turns the welcome questions into the household's starting data. The person answering
 * becomes p1; nothing from the sample data survives.
 */
export function buildOnboardingState(a: OnboardingAnswers, now = new Date()): AppState {
  const incomes: Income[] = [];
  if (a.me.salary > 0) incomes.push({ id: 'sueldo-p1', partnerId: 'p1', label: 'Sueldo', amount: a.me.salary, type: 'sueldo' });
  if (a.partner.salary > 0) incomes.push({ id: 'sueldo-p2', partnerId: 'p2', label: 'Sueldo', amount: a.partner.salary, type: 'sueldo' });

  const cards: CreditCard[] = a.cards.map((c, i) => ({
    id: c.id,
    name: c.name.trim() || 'Tarjeta',
    brand: c.brand,
    limit: c.limit,
    closingDay: c.closingDay,
    dueDay: c.dueDay,
    color: CARD_COLORS[i % CARD_COLORS.length],
    ownerId: 'p1',
    lastDigits: '',
  }));
  const cardIds = new Set(cards.map((c) => c.id));

  const debts: Expense[] = a.debts.map((d) => {
    const total = Math.max(1, Math.round(d.total));
    const remaining = Math.min(total, Math.max(1, Math.round(d.remaining)));
    const base = { id: d.id, description: d.description.trim() || 'Deuda', category: 'otros' as const, horizon: 'mensual' as const };
    const common = { paidBy: 'p1' as const, split: 'individual' as const, isHormiga: false };
    if (d.cardId && cardIds.has(d.cardId)) {
      // Back-date the purchase so exactly `remaining` installments are still ahead (this month's
      // statement included): a purchase on the 1st is paid the following month.
      return { ...base, ...common, amount: d.monthly * total, date: firstOfMonth(now, -(total - remaining) - 1), paymentMethod: 'credito', cardId: d.cardId, installments: total, fixed: false };
    }
    // A loan: a fixed monthly payment that ends with its last installment.
    return { ...base, ...common, amount: d.monthly, date: firstOfMonth(now, 0), endDate: firstOfMonth(now, remaining - 1), paymentMethod: 'debito', installments: 1, fixed: true };
  });

  const fixed: Expense[] = a.fixed.map((f) => ({
    id: f.id,
    amount: f.amount,
    description: f.description.trim() || 'Gasto fijo',
    category: f.category,
    date: firstOfMonth(now, 0),
    horizon: 'mensual',
    paymentMethod: 'debito',
    installments: 1,
    paidBy: 'p1',
    split: 'proporcional',
    isHormiga: false,
    fixed: true,
  }));

  return {
    version: STATE_VERSION,
    viewMode: 'pareja',
    partners: [
      { id: 'p1', name: a.me.name.trim() || 'Yo', avatar: a.me.avatar, color: PARTNER_COLORS[0] },
      { id: 'p2', name: a.partner.name.trim() || 'Mi pareja', avatar: a.partner.avatar, color: PARTNER_COLORS[1] },
    ],
    incomes,
    cards,
    expenses: [...fixed, ...debts],
    goals: [],
  };
}
