import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import { FinanceProvider, useFinance } from '../context/FinanceContext';
import { createSampleData } from '../data/sampleData';
import { BACKUP_PREFIX, STORAGE_KEY } from '../data/storage';
import { expense } from './fixtures';

const wrapper = ({ children }: { children: React.ReactNode }) => <FinanceProvider>{children}</FinanceProvider>;

async function allItems(): Promise<Record<string, string | null>> {
  const keys = await AsyncStorage.getAllKeys();
  const pairs = await AsyncStorage.multiGet(keys);
  return Object.fromEntries(pairs);
}

describe('FinanceProvider persistence', () => {
  let alertSpy: jest.SpiedFunction<typeof Alert.alert>;

  beforeEach(async () => {
    await AsyncStorage.clear();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it('loads saved data and persists new changes', async () => {
    const saved = createSampleData();
    saved.expenses = [expense({ id: 'mine', amount: 1234 })];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved));

    const { result } = await renderHook(() => useFinance(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.state.expenses.map((e) => e.id)).toEqual(['mine']);

    await act(async () => result.current.saveExpense(expense({ id: 'new', amount: 99 })));
    await waitFor(async () => {
      const stored = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '{}');
      expect(stored.expenses.map((e: { id: string }) => e.id)).toEqual(['new', 'mine']);
    });
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('backs up unreadable data and warns before the app saves over it', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{corrupt');

    const { result } = await renderHook(() => useFinance(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));

    const items = await allItems();
    const backups = Object.entries(items).filter(([k]) => k.startsWith(BACKUP_PREFIX));
    expect(backups).toHaveLength(1);
    expect(backups[0][1]).toBe('{corrupt');
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe('Tus datos están a salvo');
  });

  it('starts with sample data when nothing was saved', async () => {
    const { result } = await renderHook(() => useFinance(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.state.expenses.length).toBeGreaterThan(0);
    expect(alertSpy).not.toHaveBeenCalled();
  });
});
