import type {
  AppState,
  CategoryId,
  CreditCard,
  Expense,
  Goal,
  Income,
  PartnerId,
  PaymentMethod,
  ViewMode,
} from '../types';
import { daysInMonth, isSameDay, isSameMonth, monthIndex } from './format';

// ---------- Income ----------

/** "YYYY-MM" key of the month containing `d` (local time). */
export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Recurring incomes count every month; one-off incomes (with `month`) only in that month. */
export function incomeAppliesTo(income: Income, ref = new Date()): boolean {
  return income.month === undefined || income.month === monthKey(ref);
}

export function partnerIncome(state: AppState, id: PartnerId, ref = new Date()): number {
  return state.incomes.filter((i) => i.partnerId === id && incomeAppliesTo(i, ref)).reduce((s, i) => s + i.amount, 0);
}

export function householdIncome(state: AppState, ref = new Date()): number {
  return state.incomes.filter((i) => incomeAppliesTo(i, ref)).reduce((s, i) => s + i.amount, 0);
}

/** Each partner's share of the month's household income, used by the "proporcional" split. */
export function incomeRatio(state: AppState, ref = new Date()): Record<PartnerId, number> {
  const total = householdIncome(state, ref);
  if (total <= 0) return { p1: 0.5, p2: 0.5 };
  const p1 = partnerIncome(state, 'p1', ref) / total;
  return { p1, p2: 1 - p1 };
}

export function viewIncome(state: AppState, view: ViewMode, ref = new Date()): number {
  return view === 'pareja' ? householdIncome(state, ref) : partnerIncome(state, view, ref);
}

// ---------- Expense shares ----------

/** Fraction of an expense that belongs to the given view. */
export function shareFactor(e: Expense, view: ViewMode, ratio: Record<PartnerId, number>): number {
  if (view === 'pareja') return 1;
  switch (e.split) {
    case 'mitad':
      return 0.5;
    case 'proporcional':
      return ratio[view];
    case 'individual':
      return e.paidBy === view ? 1 : 0;
  }
}

/**
 * Month (see `monthIndex`) whose card statement pays the first installment of a credit purchase.
 * A purchase up to the closing day goes into that month's statement, paid the next month;
 * after the closing day it rolls into the following statement. Without a card, assume it
 * closes at the end of the month.
 */
export function firstBillMonth(e: Expense, card?: CreditCard): number {
  const d = new Date(e.date);
  const afterClosing = card ? d.getDate() > card.closingDay : false;
  return monthIndex(d) + 1 + (afterClosing ? 1 : 0);
}

/**
 * How much of an expense hits the budget of the month containing `ref`.
 * - Annual items are handled through the monthly reserve, not here.
 * - Fixed monthly items repeat every month from their start date until their end date.
 * - Credit purchases count when the statement is paid (not when bought), spread across
 *   their installments.
 */
export function monthImpact(e: Expense, ref = new Date(), card?: CreditCard): number {
  if (e.horizon === 'anual') return 0;
  const rm = monthIndex(ref);
  if (e.fixed && e.horizon === 'mensual') return isActiveFixed(e, ref) ? e.amount : 0;
  if (e.paymentMethod === 'credito') {
    const n = Math.max(1, e.installments);
    const diff = rm - firstBillMonth(e, card);
    return diff >= 0 && diff < n ? e.amount / n : 0;
  }
  return rm === monthIndex(new Date(e.date)) ? e.amount : 0;
}

/** Card each expense was charged to, for `monthImpact`. */
export function cardLookup(state: AppState): (e: Expense) => CreditCard | undefined {
  const byId = new Map(state.cards.map((c) => [c.id, c]));
  return (e) => (e.cardId ? byId.get(e.cardId) : undefined);
}

/** A fixed monthly bill applies from its start month through its end month (if cancelled). */
export function isActiveFixed(e: Expense, ref = new Date()): boolean {
  if (!e.fixed) return false;
  const rm = monthIndex(ref);
  if (rm < monthIndex(new Date(e.date))) return false;
  return !e.endDate || rm <= monthIndex(new Date(e.endDate));
}

export function isFuture(e: Expense, today = new Date()): boolean {
  return new Date(e.date).getTime() > today.getTime() && !isSameDay(new Date(e.date), today);
}

// ---------- Month summary ----------

export interface CategoryTotal {
  category: CategoryId;
  amount: number;
}

export interface MonthSummary {
  income: number;
  variable: number; // non-fixed spending paid this month (cash, debit)
  fixed: number; // fixed monthly bills + card statements (purchases from earlier months)
  annualReserve: number; // monthly equivalent of annual bills
  totalOut: number;
  free: number;
  savingsRate: number;
  projectedSpend: number; // end-of-month projection for variable spend
  byCategory: CategoryTotal[];
  byMethod: Record<PaymentMethod, number>;
  daysElapsed: number;
  daysTotal: number;
}

export function monthSummary(state: AppState, view: ViewMode, ref = new Date()): MonthSummary {
  const ratio = incomeRatio(state, ref);
  const income = viewIncome(state, view, ref);
  let variable = 0;
  let fixed = 0;
  const cat = new Map<CategoryId, number>();
  const byMethod: Record<PaymentMethod, number> = { credito: 0, debito: 0, efectivo: 0 };

  const cardOf = cardLookup(state);
  for (const e of state.expenses) {
    const impact = monthImpact(e, ref, cardOf(e)) * shareFactor(e, view, ratio);
    if (impact <= 0) continue;
    const startedBefore = monthIndex(new Date(e.date)) < monthIndex(ref);
    if (e.fixed || startedBefore) fixed += impact;
    else variable += impact;
    cat.set(e.category, (cat.get(e.category) ?? 0) + impact);
    byMethod[e.paymentMethod] += impact;
  }

  const annualReserve =
    state.expenses
      .filter((e) => e.horizon === 'anual')
      .reduce((s, e) => s + e.amount * shareFactor(e, view, ratio), 0) / 12;

  const daysTotal = daysInMonth(ref);
  const daysElapsed = Math.max(1, ref.getDate());
  const projectedSpend = (variable / daysElapsed) * daysTotal;
  const totalOut = variable + fixed + annualReserve;
  const free = income - totalOut;

  return {
    income,
    variable,
    fixed,
    annualReserve,
    totalOut,
    free,
    savingsRate: income > 0 ? free / income : 0,
    projectedSpend,
    byCategory: [...cat.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
    byMethod,
    daysElapsed,
    daysTotal,
  };
}

// ---------- Credit cards ----------

export interface InstallmentStatus {
  perInstallment: number;
  paid: number;
  remaining: number;
  remainingAmount: number;
}

/**
 * A purchase is billed on the first closing date after it, and each installment
 * is due on the card's due day the following months. Installments whose due date
 * already passed are considered paid and no longer occupy the limit.
 */
export function installmentStatus(e: Expense, card: CreditCard, today = new Date()): InstallmentStatus {
  const n = Math.max(1, e.installments);
  const per = e.amount / n;
  if (e.fixed) {
    // A recurring subscription occupies one charge of the current cycle, until it is cancelled.
    if (!isActiveFixed(e, today)) return { perInstallment: e.amount, paid: 1, remaining: 0, remainingAmount: 0 };
    return { perInstallment: e.amount, paid: 0, remaining: 1, remainingAmount: e.amount };
  }
  const d = new Date(e.date);
  let closingYear = d.getFullYear();
  let closingMonth = d.getMonth();
  if (d.getDate() > card.closingDay) closingMonth += 1;
  let paid = 0;
  for (let k = 0; k < n; k++) {
    const due = new Date(closingYear, closingMonth + 1 + k, card.dueDay);
    if (due.getTime() <= today.getTime()) paid++;
  }
  const remaining = n - paid;
  return { perInstallment: per, paid, remaining, remainingAmount: per * remaining };
}

export interface CardUsageItem {
  expense: Expense;
  status: InstallmentStatus;
}

export interface CardUsage {
  card: CreditCard;
  used: number;
  available: number;
  pct: number;
  items: CardUsageItem[];
  byCategory: CategoryTotal[];
  nextStatement: number; // what this card bills next month (see cardBill)
}

export function cardUsage(state: AppState, card: CreditCard, today = new Date()): CardUsage {
  const items: CardUsageItem[] = [];
  const cat = new Map<CategoryId, number>();
  let used = 0;
  for (const e of state.expenses) {
    if (e.paymentMethod !== 'credito' || e.cardId !== card.id || isFuture(e, today)) continue;
    const status = installmentStatus(e, card, today);
    if (status.remainingAmount <= 0.5) continue;
    items.push({ expense: e, status });
    used += status.remainingAmount;
    cat.set(e.category, (cat.get(e.category) ?? 0) + status.remainingAmount);
  }
  items.sort((a, b) => b.status.remainingAmount - a.status.remainingAmount);
  const nextStatement = cardBill(state, card, addMonths(today, 1)).amount;
  return {
    card,
    used,
    available: Math.max(0, card.limit - used),
    pct: card.limit > 0 ? used / card.limit : 0,
    items,
    byCategory: [...cat.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
    nextStatement,
  };
}

/** First day of the month `n` months after `d`. */
export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

export interface CardBill {
  card: CreditCard;
  amount: number; // whole statement, regardless of how the purchases are split
  dueDate: Date;
}

/** What a card's statement charges in the month containing `ref`, and when it is due. */
export function cardBill(state: AppState, card: CreditCard, ref = new Date()): CardBill {
  let amount = 0;
  for (const e of state.expenses) {
    if (e.paymentMethod !== 'credito' || e.cardId !== card.id) continue;
    amount += monthImpact(e, ref, card);
  }
  const dueDay = Math.min(card.dueDay, daysInMonth(ref));
  return { card, amount, dueDate: new Date(ref.getFullYear(), ref.getMonth(), dueDay) };
}

export interface CardBills {
  total: number;
  bills: CardBill[]; // cards with something to pay, biggest first
}

/** Every card's statement for the month containing `ref`. */
export function cardBills(state: AppState, ref = new Date()): CardBills {
  const bills = state.cards
    .map((c) => cardBill(state, c, ref))
    .filter((b) => b.amount > 0.5)
    .sort((a, b) => b.amount - a.amount);
  return { total: bills.reduce((s, b) => s + b.amount, 0), bills };
}

export function allCardUsage(state: AppState, today = new Date()): CardUsage[] {
  return state.cards.map((c) => cardUsage(state, c, today));
}

// ---------- Gastos hormiga ----------

export interface HormigaStats {
  today: number;
  month: number;
  yearProjection: number;
  count: number;
  dailyAverage: number;
  topCategory?: CategoryId;
}

export function hormigaStats(state: AppState, view: ViewMode, today = new Date()): HormigaStats {
  const ratio = incomeRatio(state, today);
  let todaySum = 0;
  let month = 0;
  let count = 0;
  const cat = new Map<CategoryId, number>();
  // Rolling 30-day window ending today, so the projection doesn't jump at the start of each month.
  const DAY = 86_400_000;
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime();
  const windowStart = endOfToday - 30 * DAY;
  let windowSum = 0;
  let firstSeen = Infinity;
  for (const e of state.expenses) {
    if (!e.isHormiga) continue;
    const d = new Date(e.date);
    const value = e.amount * shareFactor(e, view, ratio);
    if (value <= 0 || d.getTime() >= endOfToday) continue;
    firstSeen = Math.min(firstSeen, d.getTime());
    if (d.getTime() >= windowStart) windowSum += value;
    if (isSameMonth(d, today)) {
      month += value;
      count++;
      cat.set(e.category, (cat.get(e.category) ?? 0) + value);
      if (isSameDay(d, today)) todaySum += value;
    }
  }
  // Average over the days of history we actually have (at least a week, at most 30).
  const historyDays = Number.isFinite(firstSeen) ? Math.ceil((endOfToday - firstSeen) / DAY) : 30;
  const dailyAverage = windowSum / Math.min(30, Math.max(7, historyDays));
  const top = [...cat.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    today: todaySum,
    month,
    yearProjection: dailyAverage * 365,
    count,
    dailyAverage,
    topCategory: top?.[0],
  };
}

// ---------- Goals ----------

export function goalSaved(goal: Goal, view: ViewMode = 'pareja'): number {
  return goal.contributions
    .filter((c) => view === 'pareja' || c.partnerId === view)
    .reduce((s, c) => s + c.amount, 0);
}

// ---------- Lists ----------

export function expensesForView(state: AppState, view: ViewMode): Expense[] {
  const ratio = incomeRatio(state);
  return state.expenses
    .filter((e) => shareFactor(e, view, ratio) > 0)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

// ---------- Calendar ----------

export interface CalendarEntry {
  expense: Expense;
  amount: number; // this view's share
}

export interface CalendarDay {
  total: number;
  items: CalendarEntry[];
  hasHormiga: boolean;
}

export interface MonthCalendar {
  days: Map<number, CalendarDay>;
  max: number;
  total: number;
  activeDays: number;
  topDay?: number;
}

/**
 * Spending per day of a month. Purchases count on the day they happened (full amount,
 * even in installments). Fixed monthly bills, when included, appear on their day every month
 * while they are active.
 */
export function monthCalendar(
  state: AppState,
  view: ViewMode,
  year: number,
  month: number,
  includeFixed: boolean,
  today = new Date(),
): MonthCalendar {
  const ref = new Date(year, month, 1);
  const ratio = incomeRatio(state, ref);
  const days = new Map<number, CalendarDay>();
  const lastDay = daysInMonth(ref);

  const add = (day: number, expense: Expense) => {
    const amount = expense.amount * shareFactor(expense, view, ratio);
    if (amount <= 0) return;
    const d = days.get(day) ?? { total: 0, items: [], hasHormiga: false };
    d.total += amount;
    d.items.push({ expense, amount });
    d.hasHormiga = d.hasHormiga || expense.isHormiga;
    days.set(day, d);
  };

  for (const e of state.expenses) {
    const d = new Date(e.date);
    if (e.fixed && e.horizon === 'mensual') {
      if (!includeFixed || !isActiveFixed(e, ref)) continue;
      const day = Math.min(d.getDate(), lastDay);
      if (new Date(year, month, day).getTime() > today.getTime()) continue;
      add(day, e);
      continue;
    }
    if (d.getFullYear() !== year || d.getMonth() !== month || isFuture(e, today)) continue;
    add(d.getDate(), e);
  }

  let max = 0;
  let total = 0;
  let topDay: number | undefined;
  for (const [day, d] of days) {
    total += d.total;
    if (d.total > max) {
      max = d.total;
      topDay = day;
    }
    d.items.sort((a, b) => b.amount - a.amount);
  }
  return { days, max, total, activeDays: days.size, topDay };
}
