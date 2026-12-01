import { useIsFocused } from 'expo-router';
import React, { createContext, useContext } from 'react';

/**
 * Whether the screen a component lives in is the one on display.
 * Defaults to true so components outside a tab screen (sheets, splash) keep animating.
 */
const ScreenFocusContext = createContext(true);

export function useScreenFocused(): boolean {
  return useContext(ScreenFocusContext);
}

/** Wrap a tab screen so its children can pause work (animations) while it is in the background. */
export function ScreenFocusProvider({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  return <ScreenFocusContext.Provider value={focused}>{children}</ScreenFocusContext.Provider>;
}
