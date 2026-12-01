import React from 'react';
import { ScreenFocusProvider } from '../../context/ScreenFocus';
import { useSheets } from '../../context/SheetsContext';
import { CardsScreen } from '../../screens/CardsScreen';

export default function TarjetasRoute() {
  const { openCardForm } = useSheets();
  return (
    <ScreenFocusProvider>
      <CardsScreen onAddCard={() => openCardForm()} />
    </ScreenFocusProvider>
  );
}
