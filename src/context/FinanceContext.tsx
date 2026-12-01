import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createSampleData, STATE_VERSION } from '../data/sampleData';
import type { AppState, Contribution, CreditCard, Expense, Goal, Income, Partner, PartnerId, ViewMode } from '../types';

const STORAGE_KEY = 'caiza:state:v1';

type Action =
  | { type: 'hydrate'; state: AppState }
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

function isValidState(value: unknown): value is AppState {
  const v = value as AppState | null;
  return !!v && v.version === STATE_VERSION && Array.isArray(v.expenses) && Array.isArray(v.partners) && v.partners.length === 2;
}

interface FinanceContextValue {
  state: AppState;
  ready: boolean;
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
  partnerName: (id: PartnerId) => string;
  partner: (id: PartnerId) => Partner;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => createSampleData());
  const [ready, setReady] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isValidState(parsed)) dispatch({ type: 'hydrate', state: parsed });
        }
      } catch {
        // Corrupt storage: keep the sample data and overwrite on next save.
      } finally {
        hydrated.current = true;
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const partner = useCallback((id: PartnerId) => state.partners.find((p) => p.id === id) ?? state.partners[0], [state.partners]);

  const value = useMemo<FinanceContextValue>(
    () => ({
      state,
      ready,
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
      partnerName: (id) => partner(id).name,
      partner,
    }),
    [state, ready, partner],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
