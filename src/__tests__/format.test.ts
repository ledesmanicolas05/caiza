import { describe, expect, it } from '@jest/globals';
import {
  formatAmountInput,
  formatCompact,
  formatDateShort,
  formatMoney,
  formatPercent,
  parseAmount,
} from '../utils/format';
import { at, TODAY } from './fixtures';

describe('formatMoney (ARS)', () => {
  it('groups thousands with dots', () => {
    expect(formatMoney(1234567)).toBe('$1.234.567');
    expect(formatMoney(900)).toBe('$900');
    expect(formatMoney(0)).toBe('$0');
  });

  it('rounds to whole pesos by default', () => {
    expect(formatMoney(1234.6)).toBe('$1.235');
  });

  it('uses a comma for decimals when asked', () => {
    expect(formatMoney(1234.5, { decimals: true })).toBe('$1.234,50');
  });

  it('prefixes negatives and optional plus sign', () => {
    expect(formatMoney(-2500)).toBe('-$2.500');
    expect(formatMoney(2500, { sign: true })).toBe('+$2.500');
    expect(formatMoney(0, { sign: true })).toBe('$0');
  });

  it('treats non-finite values as zero', () => {
    expect(formatMoney(NaN)).toBe('$0');
    expect(formatMoney(Infinity)).toBe('$0');
  });
});

describe('formatCompact', () => {
  it('uses millions with one decimal', () => {
    expect(formatCompact(1_500_000)).toBe('$1,5 M');
    expect(formatCompact(2_000_000)).toBe('$2 M');
    expect(formatCompact(12_400_000)).toBe('$12 M');
  });

  it('uses "mil" from ten thousand', () => {
    expect(formatCompact(350_000)).toBe('$350 mil');
    expect(formatCompact(9_999)).toBe('$9.999');
  });

  it('keeps the sign', () => {
    expect(formatCompact(-1_500_000)).toBe('-$1,5 M');
  });
});

describe('amount input helpers', () => {
  it('formats digits as the user types', () => {
    expect(formatAmountInput('12500')).toBe('12.500');
    expect(formatAmountInput('0012500')).toBe('12.500');
    expect(formatAmountInput('$ 1a2b3')).toBe('123');
    expect(formatAmountInput('')).toBe('');
  });

  it('parses grouped input back to a number', () => {
    expect(parseAmount('12.500')).toBe(12500);
    expect(parseAmount('')).toBe(0);
  });
});

describe('formatPercent', () => {
  it('rounds ratios to whole percents', () => {
    expect(formatPercent(0.555)).toBe('56%');
    expect(formatPercent(NaN)).toBe('0%');
  });
});

describe('formatDateShort', () => {
  it('says Hoy and Ayer', () => {
    expect(formatDateShort(at(2026, 10, 15), TODAY)).toBe('Hoy');
    expect(formatDateShort(at(2026, 10, 14), TODAY)).toBe('Ayer');
  });

  it('shows day + short month, adding the year only when different', () => {
    expect(formatDateShort(at(2026, 9, 3), TODAY)).toBe('3 oct');
    expect(formatDateShort(at(2025, 9, 3), TODAY)).toBe('3 oct 2025');
  });
});
