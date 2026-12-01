import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import React from 'react';
import { Text } from 'react-native';
import { AppLockProvider, LOCK_GRACE_MS, PREFS_KEY, shouldLock, useAppLock } from '../context/AppLock';

jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(),
  authenticateAsync: jest.fn(),
}));

const LA = LocalAuthentication as unknown as {
  getEnrolledLevelAsync: jest.Mock<() => Promise<number>>;
  authenticateAsync: jest.Mock<() => Promise<{ success: boolean }>>;
};

describe('shouldLock', () => {
  it('locks only when enabled and away for at least the grace period', () => {
    expect(shouldLock(true, 1000, 1000 + LOCK_GRACE_MS)).toBe(true);
    expect(shouldLock(true, 1000, 1000 + LOCK_GRACE_MS - 1)).toBe(false);
    expect(shouldLock(false, 1000, 1000 + LOCK_GRACE_MS * 10)).toBe(false);
    expect(shouldLock(true, null, Date.now())).toBe(false);
  });
});

describe('AppLockProvider', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    LA.getEnrolledLevelAsync.mockResolvedValue(3);
    LA.authenticateAsync.mockResolvedValue({ success: true });
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => <AppLockProvider>{children}</AppLockProvider>;

  it('is off by default and shows the app', async () => {
    await render(<AppLockProvider><Text>contenido</Text></AppLockProvider>);
    expect(await screen.findByText('contenido')).toBeTruthy();
    expect(screen.queryByText('Caiza está bloqueada')).toBeNull();
  });

  it('enables only after a successful check and remembers it', async () => {
    const { result } = await renderHook(() => useAppLock(), { wrapper });
    let final = false;
    await act(async () => {
      final = await result.current.setEnabled(true);
    });
    expect(final).toBe(true);
    expect(result.current.enabled).toBe(true);
    expect(JSON.parse((await AsyncStorage.getItem(PREFS_KEY))!)).toEqual({ appLock: true });
  });

  it('refuses to enable on a phone without any screen lock', async () => {
    LA.getEnrolledLevelAsync.mockResolvedValue(0);
    const { result } = await renderHook(() => useAppLock(), { wrapper });
    let final = true;
    await act(async () => {
      final = await result.current.setEnabled(true);
    });
    expect(final).toBe(false);
    expect(result.current.enabled).toBe(false);
  });

  it('starts locked when enabled and unlocks after authenticating', async () => {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ appLock: true }));
    LA.authenticateAsync.mockResolvedValueOnce({ success: false }); // first automatic prompt cancelled
    await render(<AppLockProvider><Text>contenido</Text></AppLockProvider>);
    expect(await screen.findByText('Caiza está bloqueada')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));
    await waitFor(() => expect(screen.queryByText('Caiza está bloqueada')).toBeNull());
  });
});
