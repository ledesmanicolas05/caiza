import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert, AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QuickAddSheet } from '../components/QuickAddSheet';
import { ToastProvider } from '../components/Toast';
import { FinanceProvider, useFinance } from '../context/FinanceContext';
import { createSampleData } from '../data/sampleData';
import { STORAGE_KEY } from '../data/storage';
import type { Expense } from '../types';
import { at, expense } from './fixtures';

const rent: Expense = expense({ id: 'rent', amount: 650_000, description: 'Alquiler', date: at(2026, 0, 1), horizon: 'mensual', fixed: true });

/** The rent expense as persisted on the phone. */
async function storedRent(): Promise<Expense | undefined> {
  const saved = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? '{}');
  return (saved.expenses as Expense[] | undefined)?.find((e) => e.id === 'rent');
}

function Harness() {
  const { state, ready } = useFinance();
  if (!ready) return null;
  return (
    <QuickAddSheet visible onClose={() => {}} editing={state.expenses.find((e) => e.id === 'rent')} />
  );
}

describe('QuickAddSheet — dar de baja un gasto fijo', () => {
  let alertSpy: jest.SpiedFunction<typeof Alert.alert>;

  beforeEach(async () => {
    await AsyncStorage.clear();
    const data = createSampleData();
    data.expenses = [rent];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    // Auto-confirm the destructive option of any Alert.
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons?: AlertButton[]) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
  });

  afterEach(() => alertSpy.mockRestore());

  it('saves an end date and can be reactivated', async () => {
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <FinanceProvider>
          <ToastProvider>
            <Harness />
          </ToastProvider>
        </FinanceProvider>
      </SafeAreaProvider>,
    );

    expect(await screen.findByText('Activo')).toBeTruthy();
    await fireEvent.press(screen.getByText('Dar de baja'));
    expect(await screen.findByText('Dado de baja')).toBeTruthy();

    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(async () => expect((await storedRent())?.endDate).toBeDefined());
    expect(new Date((await storedRent())!.endDate!).getMonth()).toBe(new Date().getMonth());

    await fireEvent.press(screen.getByText('Reactivar'));
    await fireEvent.press(screen.getByText('Guardar cambios'));
    await waitFor(async () => expect((await storedRent())?.endDate).toBeUndefined());
  });
});
