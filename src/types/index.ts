export type PartnerId = 'p1' | 'p2';

/** 'pareja' shows the combined household; a PartnerId filters to that partner's share. */
export type ViewMode = 'pareja' | PartnerId;

export type Horizon = 'diario' | 'mensual' | 'anual';

export type PaymentMethod = 'credito' | 'debito' | 'efectivo';

export type SplitMode = 'mitad' | 'proporcional' | 'individual';

export type CardBrand = 'visa' | 'mastercard' | 'amex';

export type CategoryId =
  | 'super'
  | 'cafe'
  | 'kiosco'
  | 'delivery'
  | 'salidas'
  | 'transporte'
  | 'hogar'
  | 'servicios'
  | 'suscripciones'
  | 'salud'
  | 'ropa'
  | 'tecnologia'
  | 'viajes'
  | 'mascotas'
  | 'regalos'
  | 'propinas'
  | 'seguros'
  | 'otros';

export interface Partner {
  id: PartnerId;
  name: string;
  avatar: string; // emoji
  color: string;
}

export type IncomeType = 'sueldo' | 'extra' | 'bono';

export interface Income {
  id: string;
  partnerId: PartnerId;
  label: string;
  amount: number; // monthly amount
  type: IncomeType;
  /** "YYYY-MM": one-off income for that month only. Absent = recurring every month. */
  month?: string;
}

export interface Expense {
  id: string;
  amount: number; // total amount (full purchase, even when paid in installments)
  description: string;
  category: CategoryId;
  date: string; // ISO
  horizon: Horizon;
  paymentMethod: PaymentMethod;
  cardId?: string;
  installments: number; // 1 when not credit
  paidBy: PartnerId;
  split: SplitMode;
  isHormiga: boolean;
  /** Monthly recurring commitment (rent, subscriptions). Counts every month from its start date. */
  fixed: boolean;
  /** Fixed bills only: last month it is charged (ISO date inside that month). Absent = still active. */
  endDate?: string;
}

export interface CreditCard {
  id: string;
  name: string;
  brand: CardBrand;
  limit: number;
  closingDay: number;
  dueDay: number;
  color: string;
  ownerId: PartnerId;
  lastDigits: string;
}

export interface Contribution {
  id: string;
  partnerId: PartnerId;
  amount: number;
  date: string;
}

export interface Goal {
  id: string;
  name: string;
  emoji: string;
  target: number;
  contributions: Contribution[];
  isEmergencyFund?: boolean;
}

export interface AppState {
  version: number;
  partners: [Partner, Partner];
  incomes: Income[];
  expenses: Expense[];
  cards: CreditCard[];
  goals: Goal[];
  viewMode: ViewMode;
}

export type InsightKind = 'demas' | 'demenos' | 'bien';

export interface Insight {
  id: string;
  kind: InsightKind;
  title: string;
  detail: string;
}

export type KaisaMood = 'neutral' | 'happy' | 'thoughtful' | 'alert' | 'panic' | 'saving';

/** Tab names; each maps to a route in src/app/(tabs). */
export type TabKey = 'inicio' | 'movimientos' | 'tarjetas' | 'pareja';

/** Filters to pre-apply when jumping to the Movimientos screen from elsewhere. */
export interface MovementsPreset {
  mode?: 'lista' | 'calendario';
  horizon?: Horizon;
  hormiga?: boolean;
}
