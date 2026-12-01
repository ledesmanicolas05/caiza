import React from 'react';
import { ScreenFocusProvider } from '../../context/ScreenFocus';
import { ProfileScreen } from '../../screens/ProfileScreen';

export default function ParejaRoute() {
  return (
    <ScreenFocusProvider>
      <ProfileScreen />
    </ScreenFocusProvider>
  );
}
