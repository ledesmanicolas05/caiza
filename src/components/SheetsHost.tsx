import React, { useMemo, useState } from 'react';
import { SheetsApi, SheetsContext } from '../context/SheetsContext';
import type { Expense } from '../types';
import { CardDetailSheet } from './CardDetailSheet';
import { CardFormSheet } from './CardFormSheet';
import { KaisaSheet } from './KaisaSheet';
import { QuickAddSheet } from './QuickAddSheet';

/**
 * Owns the app-wide bottom sheets (registrar gasto, Kaisa, detalle y alta de tarjeta)
 * and exposes them through SheetsContext. Each sheet gets a new `session` key on every
 * open so it remounts with fresh form state.
 */
export function SheetsProvider({ children }: { children: React.ReactNode }) {
  const [quickAdd, setQuickAdd] = useState<{ open: boolean; expense?: Expense; session: number }>({ open: false, session: 0 });
  const [kaisa, setKaisa] = useState<{ open: boolean; prompt?: string; session: number }>({ open: false, session: 0 });
  const [cardDetail, setCardDetail] = useState<string | undefined>();
  const [cardForm, setCardForm] = useState<{ open: boolean; id?: string; session: number }>({ open: false, session: 0 });

  const api = useMemo<SheetsApi>(
    () => ({
      openQuickAdd: (expense) => setQuickAdd((s) => ({ open: true, expense, session: s.session + 1 })),
      openKaisa: (prompt) => setKaisa((s) => ({ open: true, prompt, session: s.session + 1 })),
      openCardDetail: (id) => setCardDetail(id),
      openCardForm: (id) => setCardForm((s) => ({ open: true, id, session: s.session + 1 })),
    }),
    [],
  );

  return (
    <SheetsContext.Provider value={api}>
      {children}
      <QuickAddSheet
        key={`add-${quickAdd.session}`}
        visible={quickAdd.open}
        editing={quickAdd.expense}
        onClose={() => setQuickAdd((s) => ({ ...s, open: false }))}
      />
      <KaisaSheet
        key={`kaisa-${kaisa.session}`}
        visible={kaisa.open}
        initialPrompt={kaisa.prompt}
        onClose={() => setKaisa((s) => ({ ...s, open: false }))}
      />
      <CardDetailSheet
        cardId={cardDetail}
        onClose={() => setCardDetail(undefined)}
        onEdit={(id) => {
          setCardDetail(undefined);
          // Let the detail sheet slide out before the form slides in.
          setTimeout(() => api.openCardForm(id), 250);
        }}
      />
      <CardFormSheet
        key={`card-${cardForm.session}`}
        visible={cardForm.open}
        cardId={cardForm.id}
        onClose={() => setCardForm((s) => ({ ...s, open: false }))}
      />
    </SheetsContext.Provider>
  );
}
