import type {
  AppState,
  CardBrand,
  CategoryId,
  Contribution,
  CreditCard,
  Expense,
  Goal,
  Horizon,
  Income,
  IncomeType,
  Partner,
  PartnerId,
  PaymentMethod,
  SplitMode,
  ViewMode,
} from '../types';
import { CATEGORIES } from '../utils/categories';
import { STATE_VERSION } from './sampleData';

/*
 * Safe persistence for the whole app state.
 *
 * Saved data goes through: JSON parse → version check → step-by-step migrations →
 * normalization (repair or drop broken records). Anything that cannot be read is
 * copied to a timestamped backup key before the app may overwrite the main key,
 * so a bad update or corrupt write can never silently wipe the couple's history.
 */

export const STORAGE_KEY = 'caiza:state:v1';
export const BACKUP_PREFIX = 'caiza:state:backup:';

/** Minimal async key-value API (AsyncStorage satisfies it; tests pass an in-memory one). */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

type Raw = Record<string, unknown>;
/** Upgrades data saved at version N to version N + 1. */
export type Migration = (state: Raw) => Raw;

/**
 * Registered migrations, keyed by the version they upgrade FROM.
 * When the data model changes: bump STATE_VERSION and add `[old]: (s) => ({ ...s, version: old + 1, ... })`.
 */
export const MIGRATIONS: Record<number, Migration> = {
  // v2 adds optional Expense.endDate and Income.month. Existing data keeps its meaning:
  // no end date = still active, no month = recurring income.
  1: (s) => ({ ...s, version: 2 }),
};

export type FailReason = 'corrupt' | 'newer' | 'invalid' | 'unreadable';

export type LoadResult =
  | { status: 'empty' }
  | { status: 'ok'; state: AppState; repaired: number; migratedFrom?: number }
  | { status: 'failed'; reason: FailReason };

// ---------- Normalization ----------

const PARTNER_IDS: PartnerId[] = ['p1', 'p2'];
const VIEW_MODES: ViewMode[] = ['pareja', 'p1', 'p2'];
const HORIZONS: Horizon[] = ['diario', 'mensual', 'anual'];
const METHODS: PaymentMethod[] = ['credito', 'debito', 'efectivo'];
const SPLITS: SplitMode[] = ['mitad', 'proporcional', 'individual'];
const BRANDS: CardBrand[] = ['visa', 'mastercard', 'amex'];
const INCOME_TYPES: IncomeType[] = ['sueldo', 'extra', 'bono'];
const CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));

const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const isPositive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const isDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(new Date(v).getTime());
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

/** Counts every value we had to change or drop, so callers can tell repaired data apart. */
class Repairs {
  count = 0;
  pick<T>(value: unknown, allowed: readonly T[], fallback: T): T {
    if (allowed.includes(value as T)) return value as T;
    this.count++;
    return fallback;
  }
  bool(value: unknown): boolean {
    if (typeof value === 'boolean') return value;
    this.count++;
    return false;
  }
  list(value: unknown): unknown[] {
    if (Array.isArray(value)) return value;
    this.count++;
    return [];
  }
}

function normalizePartner(v: unknown, id: PartnerId): Partner {
  const p = isObj(v) ? v : {};
  return {
    id,
    name: str(p.name, id === 'p1' ? 'Él' : 'Ella'),
    avatar: str(p.avatar, id === 'p1' ? '🐻' : '🦊'),
    color: str(p.color, id === 'p1' ? '#60A5FA' : '#F472B6'),
  };
}

function normalizeCard(v: unknown, fix: Repairs): CreditCard | null {
  if (!isObj(v) || typeof v.id !== 'string' || !isPositive(v.limit)) {
    fix.count++;
    return null;
  }
  const day = (d: unknown, fallback: number) => {
    if (typeof d === 'number' && Number.isInteger(d) && d >= 1 && d <= 31) return d;
    fix.count++;
    return fallback;
  };
  return {
    id: v.id,
    name: str(v.name, 'Tarjeta'),
    brand: fix.pick(v.brand, BRANDS, 'visa'),
    limit: v.limit,
    closingDay: day(v.closingDay, 25),
    dueDay: day(v.dueDay, 5),
    color: str(v.color, '#27272A'),
    ownerId: fix.pick(v.ownerId, PARTNER_IDS, 'p1'),
    lastDigits: str(v.lastDigits, ''),
  };
}

function normalizeIncome(v: unknown, fix: Repairs): Income | null {
  if (!isObj(v) || typeof v.id !== 'string' || !isPositive(v.amount)) {
    fix.count++;
    return null;
  }
  const income: Income = {
    id: v.id,
    partnerId: fix.pick(v.partnerId, PARTNER_IDS, 'p1'),
    label: str(v.label, 'Ingreso'),
    amount: v.amount,
    type: fix.pick(v.type, INCOME_TYPES, 'sueldo'),
  };
  if (v.month !== undefined) {
    if (typeof v.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v.month)) income.month = v.month;
    else fix.count++;
  }
  return income;
}

function normalizeExpense(v: unknown, cardIds: Set<string>, fix: Repairs): Expense | null {
  if (!isObj(v) || typeof v.id !== 'string' || !isPositive(v.amount) || !isDate(v.date)) {
    fix.count++;
    return null;
  }
  let paymentMethod = fix.pick(v.paymentMethod, METHODS, 'debito');
  let cardId = typeof v.cardId === 'string' ? v.cardId : undefined;
  if (paymentMethod === 'credito' && (!cardId || !cardIds.has(cardId))) {
    // The card was deleted: keep the history as a debit purchase instead of losing it.
    fix.count++;
    paymentMethod = 'debito';
  }
  if (paymentMethod !== 'credito') cardId = undefined;

  let installments = 1;
  if (paymentMethod === 'credito') {
    if (typeof v.installments === 'number' && Number.isInteger(v.installments) && v.installments >= 1) installments = v.installments;
    else fix.count++;
  } else if (v.installments !== 1) {
    fix.count++;
  }

  let category: CategoryId = 'otros';
  if (typeof v.category === 'string' && CATEGORY_IDS.has(v.category)) category = v.category as CategoryId;
  else fix.count++;

  const expense: Expense = {
    id: v.id,
    amount: v.amount,
    description: str(v.description, 'Gasto'),
    category,
    date: v.date,
    horizon: fix.pick(v.horizon, HORIZONS, 'diario'),
    paymentMethod,
    installments,
    paidBy: fix.pick(v.paidBy, PARTNER_IDS, 'p1'),
    split: fix.pick(v.split, SPLITS, 'mitad'),
    isHormiga: fix.bool(v.isHormiga),
    fixed: fix.bool(v.fixed),
  };
  if (cardId) expense.cardId = cardId;
  if (v.endDate !== undefined) {
    if (expense.fixed && isDate(v.endDate)) expense.endDate = v.endDate;
    else fix.count++;
  }
  return expense;
}

function normalizeGoal(v: unknown, fix: Repairs): Goal | null {
  if (!isObj(v) || typeof v.id !== 'string' || !isPositive(v.target)) {
    fix.count++;
    return null;
  }
  const contributions: Contribution[] = [];
  for (const c of fix.list(v.contributions)) {
    if (isObj(c) && typeof c.id === 'string' && isPositive(c.amount) && isDate(c.date)) {
      contributions.push({ id: c.id, partnerId: fix.pick(c.partnerId, PARTNER_IDS, 'p1'), amount: c.amount, date: c.date });
    } else {
      fix.count++;
    }
  }
  const goal: Goal = { id: v.id, name: str(v.name, 'Meta'), emoji: str(v.emoji, '🎯'), target: v.target, contributions };
  if (v.isEmergencyFund === true) goal.isEmergencyFund = true;
  return goal;
}

const notNull = <T>(x: T | null): x is T => x !== null;

/**
 * Repairs a parsed state: fills missing lists, fixes invalid enum values and drops
 * records that can't be used. Returns null only when the data isn't Caiza data at all.
 */
export function normalizeState(value: unknown): { state: AppState; repaired: number } | null {
  if (!isObj(value) || !Array.isArray(value.partners) || value.partners.length !== 2) return null;
  const fix = new Repairs();

  const cards = fix.list(value.cards).map((c) => normalizeCard(c, fix)).filter(notNull);
  const cardIds = new Set(cards.map((c) => c.id));

  const state: AppState = {
    version: typeof value.version === 'number' ? value.version : STATE_VERSION,
    viewMode: fix.pick(value.viewMode, VIEW_MODES, 'pareja'),
    partners: [normalizePartner(value.partners[0], 'p1'), normalizePartner(value.partners[1], 'p2')],
    incomes: fix.list(value.incomes).map((i) => normalizeIncome(i, fix)).filter(notNull),
    cards,
    expenses: fix.list(value.expenses).map((e) => normalizeExpense(e, cardIds, fix)).filter(notNull),
    goals: fix.list(value.goals).map((g) => normalizeGoal(g, fix)).filter(notNull),
  };
  return { state, repaired: fix.count };
}

// ---------- Parse + migrate ----------

export function parseStoredState(
  raw: string | null,
  options: { migrations?: Record<number, Migration>; currentVersion?: number } = {},
): LoadResult {
  const migrations = options.migrations ?? MIGRATIONS;
  const current = options.currentVersion ?? STATE_VERSION;
  if (raw === null) return { status: 'empty' };

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 'failed', reason: 'corrupt' };
  }
  if (!isObj(data) || typeof data.version !== 'number' || !Number.isInteger(data.version) || data.version < 1) {
    return { status: 'failed', reason: 'invalid' };
  }
  if (data.version > current) return { status: 'failed', reason: 'newer' };

  const from = data.version;
  let migrated: Raw = data;
  try {
    while ((migrated.version as number) < current) {
      const step = migrations[migrated.version as number];
      if (!step) return { status: 'failed', reason: 'invalid' };
      migrated = step(migrated);
    }
  } catch {
    return { status: 'failed', reason: 'invalid' };
  }

  const normalized = normalizeState(migrated);
  if (!normalized) return { status: 'failed', reason: 'invalid' };
  return {
    status: 'ok',
    state: { ...normalized.state, version: current },
    repaired: normalized.repaired,
    ...(from < current ? { migratedFrom: from } : {}),
  };
}

/** Reads the saved state; on failure, keeps a backup copy of whatever was stored. */
export async function loadState(store: KeyValueStore, now = new Date()): Promise<LoadResult & { backupKey?: string }> {
  let raw: string | null;
  try {
    raw = await store.getItem(STORAGE_KEY);
  } catch {
    return { status: 'failed', reason: 'unreadable' };
  }
  const result = parseStoredState(raw);
  if (result.status !== 'failed' || raw === null) return result;

  const backupKey = `${BACKUP_PREFIX}${now.toISOString()}`;
  try {
    await store.setItem(backupKey, raw);
    return { ...result, backupKey };
  } catch {
    return result;
  }
}

export async function saveState(store: KeyValueStore, state: AppState): Promise<void> {
  await store.setItem(STORAGE_KEY, JSON.stringify(state));
}
