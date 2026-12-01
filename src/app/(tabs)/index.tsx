import { router } from 'expo-router';
import React from 'react';
import { ScreenFocusProvider } from '../../context/ScreenFocus';
import { presetToParams, TAB_HREF } from '../../navigation';
import { HomeScreen } from '../../screens/HomeScreen';

export default function InicioRoute() {
  return (
    <ScreenFocusProvider>
      <HomeScreen
        onNavigate={(tab) => router.navigate(TAB_HREF[tab])}
        onOpenMovements={(preset) => router.navigate({ pathname: '/movimientos', params: presetToParams(preset) })}
      />
    </ScreenFocusProvider>
  );
}
