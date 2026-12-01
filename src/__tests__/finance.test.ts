import { describe, expect, it } from '@jest/globals';
import {
  cardBill,
  cardBills,
  cardUsage,
  expensesForView,
  goalSaved,
  hormigaStats,
  incomeRatio,
  installmentStatus,
  monthCalendar,
  monthImpact,
  monthSummary,
  shareFactor,
} from '../utils/finance';
import { at, CARD, expense, makeState, TODAY } from './fixtures';

const NOV = new Date(2026, 10, 15);
const DEC = new Date(2026, 11, 15);
const OCT = new Date(2026, 9, 15);

describe('income ratio and shares', () => {
  const state = makeState();

  it('computes each partner share of household income', () => {
    expect(incomeRatio(state)).toEqual({ p1: 0.75, p2: 0.25 });
  });

  it('falls back to 50/50 without income', () => {
    expect(incomeRatio(makeState({ incomes: [] }))).toEqual({ p1: 0.5, p2: 0.5 });
  });

  it('splits by mode', () => {
    const ratio = incomeRatio(state);
    expect(shareFactor(expense({ amount: 100, split: 'mitad' }), 'p2', ratio)).toBe(0.5);
    expect(shareFactor(expense({ amount: 100, split: 'proporcional' }), 'p1', ratio)).toBe(0.75);
    expect(shareFactor(expense({ amount: 100, split: 'individual', paidBy: 'p1' }), 'p1', ratio)).toBe(1);
    expect(shareFactor(expense({ amount: 100, split: 'individual', paidBy: 'p1' }), 'p2', ratio)).toBe(0);
    expect(shareFactor(expense({ amount: 100, split: 'individual' }), 'pareja', ratio)).toBe(1);
  });
});

describe('monthImpact', () => {
  it('counts a one-off purchase only in its month', () => {
    const e = expense({ amount: 1000, date: at(2026, 10, 3) });
    expect(monthImpact(e, NOV)).toBe(1000);
    expect(monthImpact(e, DEC)).toBe(0);
    expect(monthImpact(e, OCT)).toBe(0);
  });

  it('spreads credit installments across N months starting with the next statement', () => {
    const e = expense({ amount: 600, date: at(2026, 9, 10), paymentMethod: 'credito', cardId: 'visa', installments: 6 });
    expect(monthImpact(e, OCT, CARD)).toBe(0); // bought in October, paid in November
    expect(monthImpact(e, NOV, CARD)).toBe(100);
    expect(monthImpact(e, new Date(2027, 3, 1), CARD)).toBe(100); // 6th month
    expect(monthImpact(e, new Date(2027, 4, 1), CARD)).toBe(0); // 7th month
  });

  it('counts a one-payment card purchase in the month its statement is paid', () => {
    const beforeClosing = expense({ amount: 900, date: at(2026, 11, 10), paymentMethod: 'credito', cardId: 'visa' });
    expect(monthImpact(beforeClosing, DEC, CARD)).toBe(0);
    expect(monthImpact(beforeClosing, new Date(2027, 0, 15), CARD)).toBe(900);
    // After the closing day (20th) it goes into the next statement.
    const afterClosing = expense({ amount: 900, date: at(2026, 11, 22), paymentMethod: 'credito', cardId: 'visa' });
    expect(monthImpact(afterClosing, new Date(2027, 0, 15), CARD)).toBe(0);
    expect(monthImpact(afterClosing, new Date(2027, 1, 15), CARD)).toBe(900);
    // Unknown card: assume it is paid the following month.
    expect(monthImpact(afterClosing, new Date(2027, 0, 15))).toBe(900);
  });

  it('repeats fixed monthly bills every month from their start', () => {
    const e = expense({ amount: 500, date: at(2026, 5, 1), horizon: 'mensual', fixed: true });
    expect(monthImpact(e, NOV)).toBe(500);
    expect(monthImpact(e, new Date(2027, 5, 1))).toBe(500);
    expect(monthImpact(e, new Date(2026, 4, 1))).toBe(0);
  });

  it('never counts annual items directly (they go to the reserve)', () => {
    expect(monthImpact(expense({ amount: 1200, horizon: 'anual' }), NOV)).toBe(0);
  });
});

describe('installmentStatus', () => {
  it('bills a purchase before the closing day in that cycle', () => {
    // 10 Aug, closes 20 Aug → dues 5 Sep, 5 Oct, 5 Nov already passed on 15 Nov.
    const e = expense({ amount: 600, date: at(2026, 7, 10), paymentMethod: 'credito', cardId: 'visa', installments: 6 });
    expect(installmentStatus(e, CARD, TODAY)).toEqual({ perInstallment: 100, paid: 3, remaining: 3, remainingAmount: 300 });
  });

  it('moves a purchase after the closing day to the next cycle', () => {
    // 25 Aug, after closing → first due 5 Oct; 5 Oct + 5 Nov passed.
    const e = expense({ amount: 600, date: at(2026, 7, 25), paymentMethod: 'credito', cardId: 'visa', installments: 6 });
    expect(installmentStatus(e, CARD, TODAY).paid).toBe(2);
  });

  it('keeps a recent single payment fully occupying the limit', () => {
    const e = expense({ amount: 900, date: at(2026, 10, 12), paymentMethod: 'credito', cardId: 'visa' });
    expect(installmentStatus(e, CARD, TODAY).remainingAmount).toBe(900);
  });

  it('treats fixed card subscriptions as one current charge', () => {
    const e = expense({ amount: 50, date: at(2025, 0, 1), paymentMethod: 'credito', cardId: 'visa', fixed: true, horizon: 'mensual' });
    expect(installmentStatus(e, CARD, TODAY).remainingAmount).toBe(50);
  });
});

describe('cardBill', () => {
  const other = { ...CARD, id: 'other', name: 'Master', dueDay: 31 };
  const state = makeState({
    cards: [CARD, other],
    expenses: [
      expense({ amount: 900, date: at(2026, 10, 12), paymentMethod: 'credito', cardId: 'visa' }), // December
      expense({ amount: 600, date: at(2026, 10, 25), paymentMethod: 'credito', cardId: 'visa', installments: 3 }), // after closing: Jan–Mar
      expense({ amount: 50, date: at(2025, 0, 1), paymentMethod: 'credito', cardId: 'visa', fixed: true, horizon: 'mensual' }), // every month
      expense({ amount: 400, date: at(2026, 10, 2), paymentMethod: 'credito', cardId: 'other' }), // December
      expense({ amount: 7000, date: at(2026, 10, 12), paymentMethod: 'debito' }),
    ],
  });

  it('adds up what each statement charges in a month, with its due date', () => {
    const dec = cardBill(state, CARD, new Date(2026, 11, 1));
    expect(dec.amount).toBe(950);
    expect(dec.dueDate).toEqual(new Date(2026, 11, CARD.dueDay));
    expect(cardBill(state, CARD, new Date(2027, 0, 1)).amount).toBe(250);
    // Due day clamps to short months.
    expect(cardBill(state, other, new Date(2027, 1, 1)).dueDate).toEqual(new Date(2027, 1, 28));
  });

  it('totals every card, biggest first, skipping empty ones', () => {
    const dec = cardBills(state, new Date(2026, 11, 1));
    expect(dec.total).toBe(1350);
    expect(dec.bills.map((b) => b.card.id)).toEqual(['visa', 'other']);
    expect(cardBills(state, new Date(2027, 0, 1)).bills.map((b) => b.card.id)).toEqual(['visa']);
  });
});

describe('cardUsage', () => {
  it('sums what still occupies the limit, ignoring other cards, debit and future items', () => {
    const state = makeState({
      expenses: [
        expense({ amount: 600, date: at(2026, 7, 10), paymentMethod: 'credito', cardId: 'visa', installments: 6, category: 'tecnologia' }), // 300 left
        expense({ amount: 900, date: at(2026, 10, 12), paymentMethod: 'credito', cardId: 'visa', category: 'super' }), // 900
        expense({ amount: 5000, date: at(2026, 10, 12), paymentMethod: 'credito', cardId: 'other' }),
        expense({ amount: 7000, date: at(2026, 10, 12), paymentMethod: 'debito' }),
        expense({ amount: 8000, date: at(2026, 11, 20), paymentMethod: 'credito', cardId: 'visa' }), // future
        expense({ amount: 300, date: at(2026, 0, 10), paymentMethod: 'credito', cardId: 'visa', installments: 3 }), // fully paid
      ],
    });
    const u = cardUsage(state, CARD, TODAY);
    expect(u.used).toBe(1200);
    expect(u.available).toBe(1_198_800);
    expect(u.pct).toBeCloseTo(0.001);
    expect(u.items).toHaveLength(2);
    expect(u.items[0].expense.amount).toBe(900); // sorted by remaining amount
    expect(u.byCategory.map((c) => c.category)).toEqual(['super', 'tecnologia']);
    expect(u.nextStatement).toBe(1000); // December bill: 900 + one 100 installment
  });

  it('never reports negative availability', () => {
    const state = makeState({
      expenses: [expense({ amount: 2_000_000, date: at(2026, 10, 12), paymentMethod: 'credito', cardId: 'visa' })],
    });
    expect(cardUsage(state, CARD, TODAY).available).toBe(0);
  });
});

describe('hormigaStats', () => {
  it('adds today and month, and projects a year from the last 30 days', () => {
    const state = makeState({
      expenses: [
        expense({ amount: 1000, date: at(2026, 10, 15, 9), isHormiga: true }),
        expense({ amount: 2000, date: at(2026, 10, 2), isHormiga: true, category: 'cafe' }),
        expense({ amount: 9000, date: at(2026, 9, 30), isHormiga: true }), // last month, inside the 30-day window
        expense({ amount: 500, date: at(2026, 8, 1), isHormiga: true }), // older: only proves there is history
        expense({ amount: 5000, date: at(2026, 10, 15), isHormiga: false }),
      ],
    });
    const h = hormigaStats(state, 'pareja', TODAY);
    expect(h.today).toBe(1000);
    expect(h.month).toBe(3000);
    expect(h.count).toBe(2);
    expect(h.dailyAverage).toBe(400); // 12.000 in the last 30 days
    expect(h.yearProjection).toBe(146000);
    expect(h.topCategory).toBe('cafe');
  });

  it('does not explode at the start of a month with little history', () => {
    // Only one coffee, yesterday: averaging over 2 days would project $182.500/year.
    const state = makeState({ expenses: [expense({ amount: 1000, date: at(2026, 10, 1), isHormiga: true })] });
    const h = hormigaStats(state, 'pareja', new Date(2026, 10, 2, 12));
    expect(h.dailyAverage).toBeCloseTo(1000 / 7); // at least a week
    expect(h.yearProjection).toBeCloseTo((1000 / 7) * 365);
  });

  it('projects zero without ant expenses', () => {
    expect(hormigaStats(makeState(), 'pareja', TODAY).yearProjection).toBe(0);
  });

  it('applies partner shares', () => {
    const state = makeState({ expenses: [expense({ amount: 1000, date: at(2026, 10, 15), isHormiga: true, split: 'mitad' })] });
    expect(hormigaStats(state, 'p2', TODAY).today).toBe(500);
  });
});

describe('monthSummary', () => {
  const state = makeState({
    expenses: [
      expense({ amount: 100_000, date: at(2026, 5, 1), horizon: 'mensual', fixed: true }), // fixed
      expense({ amount: 60_000, date: at(2026, 9, 10), paymentMethod: 'credito', cardId: 'visa', installments: 6 }), // 10k cuota from past purchase → fixed
      expense({ amount: 20_000, date: at(2026, 10, 5) }), // variable
      expense({ amount: 50_000, date: at(2026, 10, 5), paymentMethod: 'credito', cardId: 'visa' }), // paid next month
      expense({ amount: 120_000, horizon: 'anual', date: at(2026, 2, 1) }), // reserve 10k
    ],
  });

  it('splits fixed, variable and annual reserve and computes the free cash', () => {
    const s = monthSummary(state, 'pareja', TODAY);
    expect(s.income).toBe(400_000);
    expect(s.fixed).toBe(110_000);
    expect(s.variable).toBe(20_000);
    expect(s.annualReserve).toBe(10_000);
    expect(s.totalOut).toBe(140_000);
    expect(s.free).toBe(260_000);
    expect(s.savingsRate).toBeCloseTo(0.65);
  });

  it('projects variable spending to the end of the month', () => {
    const s = monthSummary(state, 'pareja', TODAY);
    expect(s.projectedSpend).toBe(40_000); // 20k in 15 of 30 days
  });

  it('shows only the partner share in individual views', () => {
    expect(monthSummary(state, 'p1', TODAY).income).toBe(300_000);
    expect(monthSummary(state, 'p1', TODAY).variable).toBe(10_000); // 50/50
  });
});

describe('expensesForView', () => {
  it('hides the other partner individual expenses and sorts newest first', () => {
    const mine = expense({ amount: 1, paidBy: 'p1', split: 'individual', date: at(2026, 10, 1) });
    const theirs = expense({ amount: 2, paidBy: 'p2', split: 'individual', date: at(2026, 10, 2) });
    const shared = expense({ amount: 3, date: at(2026, 10, 3) });
    const list = expensesForView(makeState({ expenses: [mine, theirs, shared] }), 'p1');
    expect(list.map((e) => e.id)).toEqual([shared.id, mine.id]);
  });
});

describe('goalSaved', () => {
  it('sums contributions, optionally per partner', () => {
    const goal = {
      id: 'g',
      name: 'Viaje',
      emoji: '✈️',
      target: 1000,
      contributions: [
        { id: 'a', partnerId: 'p1' as const, amount: 300, date: at(2026, 10, 1) },
        { id: 'b', partnerId: 'p2' as const, amount: 200, date: at(2026, 10, 2) },
      ],
    };
    expect(goalSaved(goal)).toBe(500);
    expect(goalSaved(goal, 'p2')).toBe(200);
  });
});

describe('monthCalendar', () => {
  const state = makeState({
    expenses: [
      expense({ amount: 1000, date: at(2026, 10, 3) }),
      expense({ amount: 4000, date: at(2026, 10, 3), isHormiga: true }),
      expense({ amount: 2000, date: at(2026, 10, 9) }),
      expense({ amount: 50_000, date: at(2026, 5, 1), horizon: 'mensual', fixed: true }),
      expense({ amount: 9999, date: at(2026, 10, 20) }), // future
    ],
  });

  it('groups spending per day and finds the most expensive day', () => {
    const cal = monthCalendar(state, 'pareja', 2026, 10, false, TODAY);
    expect(cal.days.get(3)?.total).toBe(5000);
    expect(cal.days.get(3)?.hasHormiga).toBe(true);
    expect(cal.days.get(9)?.total).toBe(2000);
    expect(cal.days.has(20)).toBe(false);
    expect(cal.total).toBe(7000);
    expect(cal.activeDays).toBe(2);
    expect(cal.topDay).toBe(3);
    expect(cal.days.get(3)?.items[0].amount).toBe(4000); // biggest first
  });

  it('places fixed bills on their day only when included', () => {
    const cal = monthCalendar(state, 'pareja', 2026, 10, true, TODAY);
    expect(cal.days.get(1)?.total).toBe(50_000);
    expect(cal.topDay).toBe(1);
  });
});
