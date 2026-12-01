import { createContext, useContext } from 'react';
import type { Expense } from '../types';

/** Lets any screen open the app-level bottom sheets without prop drilling. */
export interface SheetsApi {
  openQuickAdd: (expense?: Expense) => void;
  openKaisa: (prompt?: string) => void;
  openCardDetail: (cardId: string) => void;
  /** New card when called without an id. */
  openCardForm: (cardId?: string) => void;
}

export const SheetsContext = createContext<SheetsApi | null>(null);

export function useSheets(): SheetsApi {
  const ctx = useContext(SheetsContext);
  if (!ctx) throw new Error('useSheets must be used inside SheetsProvider');
  return ctx;
}
