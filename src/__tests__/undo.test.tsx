import { beforeEach, describe, expect, it } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider, useDeleteExpenseWithUndo } from '../components/Toast';
import { FinanceProvider, useFinance } from '../context/FinanceContext';
import { createSampleData } from '../data/sampleData';
import { STORAGE_KEY } from '../data/storage';
import { expense } from './fixtures';

const coffee = expense({ id: 'coffee', amount: 4200, description: 'Café', isHormiga: true });

let remove: ((e: typeof coffee) => void) | null = null;
function Screen() {
  const { state, ready } = useFinance();
  const del = useDeleteExpenseWithUndo();
  // Expose the action to the test without reassigning during render.
  React.useEffect(() => {
    remove = del;
  }, [del]);
  if (!ready) return null;
  return <Text>{state.expenses.some((e) => e.id === 'coffee') ? 'tiene café' : 'sin café'}</Text>;
}

describe('delete with undo', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    const data = createSampleData();
    data.expenses = [coffee];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  });

  it('removes the expense, shows Deshacer, and restores it', async () => {
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <FinanceProvider>
          <ToastProvider>
            <Screen />
          </ToastProvider>
        </FinanceProvider>
      </SafeAreaProvider>,
    );
    expect(await screen.findByText('tiene café')).toBeTruthy();

    await act(async () => remove!(coffee));
    expect(await screen.findByText('sin café')).toBeTruthy();
    expect(screen.getByText('Eliminaste "Café"')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Deshacer' }));
    expect(await screen.findByText('tiene café')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Eliminaste "Café"')).toBeNull());
  });
});
