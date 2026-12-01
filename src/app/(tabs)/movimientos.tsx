import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ScreenFocusProvider } from '../../context/ScreenFocus';
import { MovementsParams, paramsToPreset } from '../../navigation';
import { SearchScreen } from '../../screens/SearchScreen';

export default function MovimientosRoute() {
  const params = useLocalSearchParams<MovementsParams>();
  return (
    <ScreenFocusProvider>
      {/* A new nonce remounts the screen so jumping in with filters starts clean. */}
      <SearchScreen key={params.n ?? 'default'} preset={paramsToPreset(params)} />
    </ScreenFocusProvider>
  );
}
