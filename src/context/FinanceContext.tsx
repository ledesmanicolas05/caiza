import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { createSampleData } from '../data/sampleData';
import { FailReason, loadState, saveState } from '../data/storage';
import type { AppState, Contribution, CreditCard, Expense, Goal, Income, Partner, PartnerId, ViewMode } from '../types';

const LOAD_MESSAGES: Record<FailReason, string> = {
  newer:
    'Tus datos se guardaron con una versión más nueva de Caiza. Hicimos una copia de seguridad y por ahora ves datos de ejemplo: actualizá la app para recuperarlos.',
  corrupt:
    'No pudimos leer tus datos guardados. Hicimos una copia de seguridad para no perderlos y arrancamos con datos de ejemplo.',
  invalid:
    'Tus datos guardados tienen un formato que no reconocemos. Hicimos una copia de seguridad para no perderlos y arrancamos con datos de ejemplo.',
  unreadable:
    'No pudimos acceder al almacenamiento del teléfono. Para no pisar tus datos, los cambios de esta sesión no se van a guardar. Cerrá y volvé a abrir la app.',
};

type Action =
  | { type: 'hydrate'; state: AppState }
  /** Data from the other phone (sync): keeps this device's view mode. */
  | { type: 'replaceData'; state: AppState }
  | { type: 'reset' }
  | { type: 'setView'; view: ViewMode }
  | { type: 'upsertExpense'; expense: Expense }
  | { type: 'deleteExpense'; id: string }
  | { type: 'upsertCard'; card: CreditCard }
  | { type: 'deleteCard'; id: string }
  | { type: 'upsertIncome'; income: Income }
  | { type: 'deleteIncome'; id: string }
  | { type: 'updatePartner'; id: PartnerId; patch: Partial<Omit<Partner, 'id'>> }
  | { type: 'upsertGoal'; goal: Goal }
  | { type: 'deleteGoal'; id: string }
  | { type: 'addContribution'; goalId: string; contribution: Contribution };

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const copy = list.slice();
  copy[idx] = item;
  return copy;
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'hydrate':
      return action.state;
    case 'replaceData':
      return { ...action.state, viewMode: state.viewMode };
    case 'reset':
      return createSampleData();
    case 'setView':
      return { ...state, viewMode: action.view };
    case 'upsertExpense':
      return { ...state, expenses: upsert(state.expenses, action.expense) };
    case 'deleteExpense':
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.id) };
    case 'upsertCard':
      return { ...state, cards: upsert(state.cards, action.card) };
    case 'deleteCard':
      // Expenses keep their history but move to "débito" so they stop occupying a missing card.
      return {
        ...state,
        cards: state.cards.filter((c) => c.id !== action.id),
        expenses: state.expenses.map((e) =>
          e.cardId === action.id ? { ...e, cardId: undefined, paymentMethod: 'debito', installments: 1 } : e,
        ),
      };
    case 'upsertIncome':
      return { ...state, incomes: upsert(state.incomes, action.income) };
    case 'deleteIncome':
      return { ...state, incomes: state.incomes.filter((i) => i.id !== action.id) };
    case 'updatePartner': {
      const partners = state.partners.map((p) => (p.id === action.id ? { ...p, ...action.patch } : p)) as [Partner, Partner];
      return { ...state, partners };
    }
    case 'upsertGoal':
      return { ...state, goals: upsert(state.goals, action.goal) };
    case 'deleteGoal':
      return { ...state, goals: state.goals.filter((g) => g.id !== action.id) };
    case 'addContribution':
      return {
        ...state,
        goals: state.goals.map((g) =>
          g.id === action.goalId ? { ...g, contributions: [...g.contributions, action.contribution] } : g,
        ),
      };
  }
}

/** Everything that changes data. Stable for the app's lifetime (only wraps `dispatch`). */
export interface FinanceActions {
  setView: (view: ViewMode) => void;
  saveExpense: (expense: Expense) => void;
  deleteExpense: (id: string) => void;
  saveCard: (card: CreditCard) => void;
  deleteCard: (id: string) => void;
  saveIncome: (income: Income) => void;
  deleteIncome: (id: string) => void;
  updatePartner: (id: PartnerId, patch: Partial<Omit<Partner, 'id'>>) => void;
  saveGoal: (goal: Goal) => void;
  deleteGoal: (id: string) => void;
  addContribution: (goalId: string, contribution: Contribution) => void;
  resetSample: () => void;
  replaceData: (state: AppState) => void;
}

interface FinanceContextValue extends FinanceActions {
  state: AppState;
  ready: boolean;
  partnerName: (id: PartnerId) => string;
  partner: (id: PartnerId) => Partner;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);
const FinanceActionsContext = createContext<FinanceActions | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => createSampleData());
  const [ready, setReady] = useState(false);
  /** Saving starts only after loading, and stays off if we couldn't safely back up unreadable data. */
  const canSave = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await loadState(AsyncStorage);
      if (cancelled) return;
      if (result.status === 'ok') {
        dispatch({ type: 'hydrate', state: result.state });
        canSave.current = true;
      } else if (result.status === 'empty') {
        canSave.current = true;
      } else {
        // Overwriting is only safe once the unreadable data has a backup copy.
        canSave.current = !!result.backupKey;
        const reason: FailReason = result.backupKey ? result.reason : 'unreadable';
        Alert.alert('Tus datos están a salvo', LOAD_MESSAGES[reason]);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!canSave.current) return;
    saveState(AsyncStorage, state).catch(() => {});
  }, [state]);

  const partner = useCallback((id: PartnerId) => state.partners.find((p) => p.id === id) ?? state.partners[0], [state.partners]);

  // `dispatch` never changes, so the actions object is created once.
  const actions = useMemo<FinanceActions>(
    () => ({
      setView: (view) => dispatch({ type: 'setView', view }),
      saveExpense: (expense) => dispatch({ type: 'upsertExpense', expense }),
      deleteExpense: (id) => dispatch({ type: 'deleteExpense', id }),
      saveCard: (card) => dispatch({ type: 'upsertCard', card }),
      deleteCard: (id) => dispatch({ type: 'deleteCard', id }),
      saveIncome: (income) => dispatch({ type: 'upsertIncome', income }),
      deleteIncome: (id) => dispatch({ type: 'deleteIncome', id }),
      updatePartner: (id, patch) => dispatch({ type: 'updatePartner', id, patch }),
      saveGoal: (goal) => dispatch({ type: 'upsertGoal', goal }),
      deleteGoal: (id) => dispatch({ type: 'deleteGoal', id }),
      addContribution: (goalId, contribution) => dispatch({ type: 'addContribution', goalId, contribution }),
      resetSample: () => dispatch({ type: 'reset' }),
      replaceData: (next) => dispatch({ type: 'replaceData', state: next }),
    }),
    [],
  );

  const value = useMemo<FinanceContextValue>(
    () => ({ ...actions, state, ready, partnerName: (id) => partner(id).name, partner }),
    [actions, state, ready, partner],
  );

  return (
    <FinanceActionsContext.Provider value={actions}>
      <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
    </FinanceActionsContext.Provider>
  );
}

/** Data-changing actions only: components using just this don't re-render when data changes. */
export function useFinanceActions(): FinanceActions {
  const ctx = useContext(FinanceActionsContext);
  if (!ctx) throw new Error('useFinanceActions must be used inside FinanceProvider');
  return ctx;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
