import { DarkTheme, Slot, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KaisaAvatar } from '../components/KaisaAvatar';
import { SheetsProvider } from '../components/SheetsHost';
import { ToastProvider } from '../components/Toast';
import { AppLockProvider } from '../context/AppLock';
import { FinanceProvider, useFinance } from '../context/FinanceContext';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { SyncProvider, useSync } from '../sync/SyncProvider';
import { colors, type } from '../theme';

// Navigation surfaces use the app background instead of the default white/gray.
const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.card, border: colors.border, primary: colors.green, text: colors.text },
};

/** Kaisa splash shown on top while saved data loads (the navigator still mounts underneath). */
function LoadingOverlay() {
  const { ready } = useFinance();
  const sync = useSync();
  if (ready && (sync.status === 'disabled' || sync.ready)) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.splash]}>
      <KaisaAvatar mood="neutral" size={120} />
      <Text style={[type.small, { marginTop: 14 }]}>Kaisa está ordenando las cuentas…</Text>
    </View>
  );
}

/** Until the account and household are set up, the welcome flow replaces the tabs. */
function Gate() {
  const sync = useSync();
  // The navigator always mounts; the welcome flow covers it until it's done.
  return (
    <>
      <Slot />
      {sync.needsOnboarding && (
        <View style={StyleSheet.absoluteFill}>
          <OnboardingScreen />
        </View>
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <AppLockProvider>
        <FinanceProvider>
          <StatusBar style="light" />
          <SyncProvider>
          <ToastProvider>
            <SheetsProvider>
              <View style={styles.root}>
                <Gate />
              </View>
            </SheetsProvider>
          </ToastProvider>
            <LoadingOverlay />
          </SyncProvider>
        </FinanceProvider>
        </AppLockProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  splash: { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
