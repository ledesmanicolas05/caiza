import { beforeEach, describe, expect, it } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';
import { FinanceProvider, useFinance, useFinanceActions } from '../context/FinanceContext';
import { expense } from './fixtures';

const wrapper = ({ children }: { children: React.ReactNode }) => <FinanceProvider>{children}</FinanceProvider>;

describe('useFinanceActions', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('keeps the same actions object when data changes', async () => {
    const { result } = await renderHook(() => ({ actions: useFinanceActions(), finance: useFinance() }), { wrapper });
    await waitFor(() => expect(result.current.finance.ready).toBe(true));
    const before = result.current.actions;
    await act(async () => before.saveExpense(expense({ id: 'x', amount: 10 })));
    expect(result.current.finance.state.expenses.some((e) => e.id === 'x')).toBe(true);
    expect(result.current.actions).toBe(before);
  });

  it('does not re-render action-only consumers on data changes', async () => {
    let renders = 0;
    const { result } = await renderHook(
      () => {
        renders++;
        return useFinanceActions();
      },
      { wrapper },
    );
    await waitFor(() => expect(renders).toBeGreaterThan(0));
    const settled = renders;
    await act(async () => result.current.saveExpense(expense({ id: 'y', amount: 20 })));
    await act(async () => result.current.setView('p2'));
    expect(renders).toBe(settled);
  });
});
