import type { AppState, Expense } from '../types';

/** Bump together with a new entry in MIGRATIONS (src/data/storage.ts). */
export const STATE_VERSION = 2;

/** Builds realistic sample data with dates relative to "today" so it always looks fresh. */
export function createSampleData(now = new Date()): AppState {
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();

  const at = (date: Date, hour = 12, min = 0) => {
    date.setHours(hour, min, 0, 0);
    return date.toISOString();
  };
  /** A day inside the current month, never in the future. */
  const thisMonth = (day: number, hour = 12, min = 0) => at(new Date(y, m, Math.min(day, today)), hour, min);
  /** N days ago, but kept inside the current month. */
  const daysAgo = (n: number, hour = 12, min = 0) => at(new Date(y, m, Math.max(1, today - n)), hour, min);
  const monthsAgo = (n: number, day: number) => at(new Date(y, m - n, day));
  const inDays = (n: number) => at(new Date(y, m, today + n));

  let seq = 0;
  const e = (data: Omit<Expense, 'id' | 'installments' | 'isHormiga' | 'fixed' | 'split'> & Partial<Expense>): Expense => ({
    id: `s${++seq}`,
    installments: 1,
    isHormiga: false,
    fixed: false,
    split: 'mitad',
    ...data,
  });

  const expenses: Expense[] = [
    // ---- Monthly fixed commitments ----
    e({ amount: 650000, description: 'Alquiler depto', category: 'hogar', date: monthsAgo(6, 1), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p1', split: 'proporcional', fixed: true }),
    e({ amount: 118000, description: 'Expensas', category: 'hogar', date: monthsAgo(6, 5), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p2', split: 'proporcional', fixed: true }),
    e({ amount: 86000, description: 'Luz, gas e internet', category: 'servicios', date: monthsAgo(4, 8), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p1', fixed: true }),
    e({ amount: 24500, description: 'Netflix + Spotify', category: 'suscripciones', date: monthsAgo(5, 3), horizon: 'mensual', paymentMethod: 'credito', cardId: 'visa', paidBy: 'p2', fixed: true }),
    e({ amount: 198000, description: 'Prepaga', category: 'salud', date: monthsAgo(8, 2), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p1', split: 'proporcional', fixed: true }),
    e({ amount: 42000, description: 'Gimnasio', category: 'salud', date: monthsAgo(3, 10), horizon: 'mensual', paymentMethod: 'credito', cardId: 'master', paidBy: 'p1', split: 'individual', fixed: true }),
    e({ amount: 38000, description: 'Pilates', category: 'salud', date: monthsAgo(3, 10), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p2', split: 'individual', fixed: true }),

    // ---- Installment purchases (occupy card limits) ----
    e({ amount: 1260000, description: 'Heladera Samsung', category: 'hogar', date: monthsAgo(4, 12), horizon: 'mensual', paymentMethod: 'credito', cardId: 'visa', installments: 12, paidBy: 'p1', split: 'proporcional' }),
    e({ amount: 960000, description: 'Notebook para laburo', category: 'tecnologia', date: monthsAgo(2, 18), horizon: 'mensual', paymentMethod: 'credito', cardId: 'master', installments: 6, paidBy: 'p1', split: 'individual' }),
    e({ amount: 186000, description: 'Zapatillas running', category: 'ropa', date: monthsAgo(1, 22), horizon: 'mensual', paymentMethod: 'credito', cardId: 'master', installments: 3, paidBy: 'p2', split: 'individual' }),
    e({ amount: 210000, description: 'Colchón nuevo (cuotas)', category: 'hogar', date: thisMonth(4), horizon: 'mensual', paymentMethod: 'credito', cardId: 'master', installments: 6, paidBy: 'p2' }),

    // ---- Variable monthly spending ----
    e({ amount: 148000, description: 'Coto — compra grande', category: 'super', date: thisMonth(2, 19), horizon: 'mensual', paymentMethod: 'credito', cardId: 'visa', paidBy: 'p1' }),
    e({ amount: 96500, description: 'Carrefour', category: 'super', date: thisMonth(14, 18), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p2' }),
    e({ amount: 54000, description: 'Verdulería y carnicería', category: 'super', date: daysAgo(3, 11), horizon: 'diario', paymentMethod: 'efectivo', paidBy: 'p1' }),
    e({ amount: 68000, description: 'Cena en Palermo', category: 'salidas', date: thisMonth(9, 22), horizon: 'diario', paymentMethod: 'credito', cardId: 'master', paidBy: 'p1' }),
    e({ amount: 32000, description: 'Cine + pochoclos', category: 'salidas', date: daysAgo(5, 21), horizon: 'diario', paymentMethod: 'debito', paidBy: 'p2' }),
    e({ amount: 28000, description: 'Carga SUBE', category: 'transporte', date: thisMonth(1, 8), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p2', split: 'individual' }),
    e({ amount: 21500, description: 'Uber al aeropuerto', category: 'transporte', date: daysAgo(8, 6), horizon: 'diario', paymentMethod: 'credito', cardId: 'visa', paidBy: 'p1' }),
    e({ amount: 36000, description: 'Alimento para Michi', category: 'mascotas', date: thisMonth(6, 17), horizon: 'mensual', paymentMethod: 'debito', paidBy: 'p2' }),
    e({ amount: 45000, description: 'Regalo cumple de mamá', category: 'regalos', date: daysAgo(10, 16), horizon: 'diario', paymentMethod: 'credito', cardId: 'master', paidBy: 'p2', split: 'individual' }),

    // ---- Gastos hormiga ----
    e({ amount: 4200, description: 'Café en Lattente', category: 'cafe', date: daysAgo(0, 9, 10), horizon: 'diario', paymentMethod: 'debito', paidBy: 'p1', split: 'individual', isHormiga: true }),
    e({ amount: 3600, description: 'Medialunas', category: 'cafe', date: daysAgo(0, 9, 15), horizon: 'diario', paymentMethod: 'efectivo', paidBy: 'p1', isHormiga: true }),
    e({ amount: 2800, description: 'Alfajor y agua', category: 'kiosco', date: daysAgo(0, 16, 40), horizon: 'diario', paymentMethod: 'efectivo', paidBy: 'p2', split: 'individual', isHormiga: true }),
    e({ amount: 4500, description: 'Flat white', category: 'cafe', date: daysAgo(1, 10), horizon: 'diario', paymentMethod: 'credito', cardId: 'visa', paidBy: 'p2', split: 'individual', isHormiga: true }),
    e({ amount: 2900, description: 'Envío PedidosYa', category: 'delivery', date: daysAgo(1, 21, 30), horizon: 'diario', paymentMethod: 'credito', cardId: 'master', paidBy: 'p1', isHormiga: true }),
    e({ amount: 1500, description: 'Propina delivery', category: 'propinas', date: daysAgo(1, 21, 35), horizon: 'diario', paymentMethod: 'efectivo', paidBy: 'p1', isHormiga: true }),
    e({ amount: 3200, description: 'Kiosco: chicles y gaseosa', category: 'kiosco', date: daysAgo(2, 15), horizon: 'diario', paymentMethod: 'efectivo', paidBy: 'p1', split: 'individual', isHormiga: true }),
    e({ amount: 4200, description: 'Café en Lattente', category: 'cafe', date: daysAgo(2, 9, 5), horizon: 'diario', paymentMethod: 'debito', paidBy: 'p1', split: 'individual', isHormiga: true }),
    e({ amount: 3100, description: 'Envío Rappi', category: 'delivery', date: daysAgo(4, 22), horizon: 'diario', paymentMethod: 'credito', cardId: 'visa', paidBy: 'p2', isHormiga: true }),
    e({ amount: 5200, description: 'Café + tostado', category: 'cafe', date: daysAgo(5, 11), horizon: 'diario', paymentMethod: 'debito', paidBy: 'p2', split: 'individual', isHormiga: true }),
    e({ amount: 2600, description: 'Golosinas', category: 'kiosco', date: daysAgo(6, 18), horizon: 'diario', paymentMethod: 'efectivo', paidBy: 'p2', split: 'individual', isHormiga: true }),
    e({ amount: 4200, description: 'Café en Lattente', category: 'cafe', date: daysAgo(7, 9), horizon: 'diario', paymentMethod: 'debito', paidBy: 'p1', split: 'individual', isHormiga: true }),
    e({ amount: 2900, description: 'Envío PedidosYa', category: 'delivery', date: daysAgo(9, 21), horizon: 'diario', paymentMethod: 'credito', cardId: 'master', paidBy: 'p1', isHormiga: true }),
    e({ amount: 1000, description: 'Propina café', category: 'propinas', date: daysAgo(11, 10), horizon: 'diario', paymentMethod: 'efectivo', paidBy: 'p2', isHormiga: true }),

    // ---- Annual bills & big yearly goals ----
    e({ amount: 780000, description: 'Pasajes a Bariloche', category: 'viajes', date: monthsAgo(1, 9), horizon: 'anual', paymentMethod: 'credito', cardId: 'visa', installments: 6, paidBy: 'p2' }),
    e({ amount: 540000, description: 'Seguro del auto (anual)', category: 'seguros', date: monthsAgo(3, 15), horizon: 'anual', paymentMethod: 'debito', paidBy: 'p1', split: 'proporcional' }),
    e({ amount: 285000, description: 'Patente anual', category: 'seguros', date: inDays(24), horizon: 'anual', paymentMethod: 'debito', paidBy: 'p1', split: 'proporcional' }),
    e({ amount: 320000, description: 'Regalos de fin de año', category: 'regalos', date: inDays(21), horizon: 'anual', paymentMethod: 'debito', paidBy: 'p2' }),
    e({ amount: 48000, description: 'iCloud + dominio web', category: 'suscripciones', date: inDays(45), horizon: 'anual', paymentMethod: 'debito', paidBy: 'p2', split: 'individual' }),
  ];

  return {
    version: STATE_VERSION,
    viewMode: 'pareja',
    partners: [
      { id: 'p1', name: 'Él', avatar: '🐻', color: '#60A5FA' },
      { id: 'p2', name: 'Ella', avatar: '🦊', color: '#F472B6' },
    ],
    incomes: [
      { id: 'i1', partnerId: 'p1', label: 'Sueldo', amount: 1850000, type: 'sueldo' },
      { id: 'i2', partnerId: 'p1', label: 'Bono trimestral', amount: 150000, type: 'bono', month: `${y}-${String(m + 1).padStart(2, '0')}` },
      { id: 'i3', partnerId: 'p2', label: 'Sueldo', amount: 1420000, type: 'sueldo' },
      { id: 'i4', partnerId: 'p2', label: 'Freelance diseño', amount: 260000, type: 'extra' },
    ],
    cards: [
      { id: 'visa', name: 'Visa Galicia', brand: 'visa', limit: 3500000, closingDay: 24, dueDay: 5, color: '#1E3A8A', ownerId: 'p1', lastDigits: '4821' },
      { id: 'master', name: 'Mastercard BBVA', brand: 'mastercard', limit: 1600000, closingDay: 27, dueDay: 8, color: '#7C2D12', ownerId: 'p2', lastDigits: '9034' },
    ],
    goals: [
      {
        id: 'g1',
        name: 'Vacaciones en Brasil',
        emoji: '🏝️',
        target: 2500000,
        contributions: [
          { id: 'c1', partnerId: 'p1', amount: 400000, date: monthsAgo(3, 2) },
          { id: 'c2', partnerId: 'p2', amount: 300000, date: monthsAgo(2, 2) },
          { id: 'c3', partnerId: 'p1', amount: 200000, date: monthsAgo(1, 2) },
        ],
      },
      {
        id: 'g2',
        name: 'Fondo de emergencia',
        emoji: '🛟',
        target: 4000000,
        isEmergencyFund: true,
        contributions: [
          { id: 'c4', partnerId: 'p1', amount: 650000, date: monthsAgo(4, 1) },
          { id: 'c5', partnerId: 'p2', amount: 500000, date: monthsAgo(2, 1) },
        ],
      },
    ],
    expenses,
  };
}
