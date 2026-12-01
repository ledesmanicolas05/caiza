import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFinanceActions } from '../context/FinanceContext';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { colors, radius, spacing } from '../theme';
import type { Expense } from '../types';
import { haptic } from '../utils/haptics';

interface ToastOptions {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** ms before it hides on its own */
  duration?: number;
}

interface ToastApi {
  showToast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

/** Snackbar shown above the dock. One at a time: a new toast replaces the current one. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [toast, setToast] = useState<(ToastOptions & { id: number }) | null>(null);
  const anim = useState(() => new Animated.Value(0))[0];
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setToast(null);
  }, []);

  const showToast = useCallback(
    (options: ToastOptions) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ ...options, id: Date.now() });
      timer.current = setTimeout(hide, options.duration ?? 5000);
    },
    [hide],
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    if (!toast) return;
    if (reduced) anim.setValue(1);
    else {
      anim.setValue(0);
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 6 }).start();
    }
  }, [toast, anim, reduced]);

  const api = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.wrap,
            { bottom: Math.max(insets.bottom, 12) + 84, opacity: anim },
            { transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
          ]}
        >
          <View style={styles.toast} accessibilityLiveRegion="polite" accessibilityRole="alert">
            <Text style={styles.message} numberOfLines={2}>
              {toast.message}
            </Text>
            {toast.actionLabel && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={toast.actionLabel}
                hitSlop={12}
                onPress={() => {
                  haptic.soft();
                  toast.onAction?.();
                  hide();
                }}
              >
                <Text style={styles.action}>{toast.actionLabel}</Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

/** Deletes an expense right away and offers "Deshacer" for a few seconds. */
export function useDeleteExpenseWithUndo(): (expense: Expense) => void {
  const { deleteExpense, saveExpense } = useFinanceActions();
  const { showToast } = useToast();
  return useCallback(
    (expense: Expense) => {
      deleteExpense(expense.id);
      haptic.warning();
      showToast({
        message: `Eliminaste "${expense.description}"`,
        actionLabel: 'Deshacer',
        onAction: () => saveExpense(expense),
      });
    },
    [deleteExpense, saveExpense, showToast],
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: '#26262D',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  message: { flex: 1, color: colors.text, fontSize: 14, fontWeight: '500' },
  action: { color: colors.green, fontSize: 14, fontWeight: '800' },
});
