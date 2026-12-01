import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { buildMonthGrid, DatePicker } from '../components/DatePicker';

describe('buildMonthGrid', () => {
  it('starts weeks on Monday and pads with nulls', () => {
    // 1 Nov 2026 is a Sunday → 6 empty cells before it.
    const weeks = buildMonthGrid(2026, 10);
    expect(weeks[0]).toEqual([null, null, null, null, null, null, 1]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter((d) => d !== null)).toHaveLength(30);
  });

  it('handles months starting on Monday', () => {
    expect(buildMonthGrid(2026, 5)[0][0]).toBe(1); // 1 Jun 2026 is a Monday
  });
});

describe('DatePicker', () => {
  const value = new Date(2026, 10, 15, 9, 30);
  const max = new Date(2026, 10, 15, 23, 59);

  it('picks a day and keeps the time of day', async () => {
    const onChange = jest.fn<(d: Date) => void>();
    await render(<DatePicker value={value} onChange={onChange} maxDate={max} />);
    await fireEvent.press(screen.getByRole('button', { name: '9 de noviembre' }));
    const picked = onChange.mock.calls[0][0];
    expect([picked.getFullYear(), picked.getMonth(), picked.getDate(), picked.getHours()]).toEqual([2026, 10, 9, 9]);
  });

  it('disables days after the max date', async () => {
    await render(<DatePicker value={value} onChange={() => {}} maxDate={max} />);
    expect(screen.getByRole('button', { name: '16 de noviembre' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
  });

  it('navigates to the previous month but not past the max month', async () => {
    await render(<DatePicker value={value} onChange={() => {}} maxDate={max} />);
    expect(screen.getByText('Noviembre 2026')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mes siguiente' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByText('Octubre 2026')).toBeTruthy();
  });
});
