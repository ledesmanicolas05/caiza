export const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Formats a number as Argentine pesos: $1.234.567 (dots for thousands, comma for decimals). */
export function formatMoney(value: number, opts: { decimals?: boolean; sign?: boolean } = {}): string {
  const safe = Number.isFinite(value) ? value : 0;
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const fixed = opts.decimals ? abs.toFixed(2) : Math.round(abs).toString();
  const [intPart, dec] = fixed.split('.');
  const body = dec ? `${groupThousands(intPart)},${dec}` : groupThousands(intPart);
  const prefix = neg ? '-' : opts.sign && abs > 0 ? '+' : '';
  return `${prefix}$${body}`;
}

/** Short form for tight spaces: $1,2 M · $350 mil · $900 */
export function formatCompact(value: number): string {
  const neg = value < 0;
  const abs = Math.abs(value);
  let out: string;
  if (abs >= 1_000_000) {
    out = `$${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace('.', ',').replace(',0', '')} M`;
  } else if (abs >= 10_000) {
    out = `$${Math.round(abs / 1000)} mil`;
  } else {
    out = formatMoney(abs);
  }
  return neg ? `-${out}` : out;
}

export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio)) return '0%';
  return `${Math.round(ratio * 100)}%`;
}

/** Keeps only digits and returns them grouped with dots, for live amount inputs. */
export function formatAmountInput(text: string): string {
  const digits = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return digits ? groupThousands(digits) : '';
}

export function parseAmount(text: string): number {
  const digits = text.replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function monthIndex(d: Date): number {
  return d.getFullYear() * 12 + d.getMonth();
}

export function isSameMonth(a: Date, b: Date): boolean {
  return monthIndex(a) === monthIndex(b);
}

export function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function formatDateShort(iso: string, today = new Date()): string {
  const d = new Date(iso);
  if (isSameDay(d, today)) return 'Hoy';
  const y = new Date(today);
  y.setDate(today.getDate() - 1);
  if (isSameDay(d, y)) return 'Ayer';
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return d.getFullYear() === today.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

export function formatDateLong(iso: string): string {
  const d = new Date(iso);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

export function monthTitle(d = new Date()): string {
  const m = MONTHS[d.getMonth()];
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${d.getFullYear()}`;
}

export function uid(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
