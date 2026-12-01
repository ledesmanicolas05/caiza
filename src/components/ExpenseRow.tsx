import React, { useMemo, useState } from 'react';
import { Alert, Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Bug, Trash2 } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { colors, radius, spacing } from '../theme';
import type { Expense } from '../types';
import { getCategory, PAYMENT_LABELS } from '../utils/categories';
import { formatDateShort, formatMoney } from '../utils/format';
import { haptic } from '../utils/haptics';
import { CategoryIcon } from './CategoryIcon';

const ACTION_W = 84;

/** Expense row: tap to edit, swipe left to reveal "Eliminar". */
export function ExpenseRow({ expense, onPress, share = 1 }: { expense: Expense; onPress?: () => void; share?: number }) {
  const { deleteExpense, partner, state } = useFinance();
  const x = useState(() => new Animated.Value(0))[0];
  const [isOpen, setIsOpen] = useState(false);

  const snap = (to: number) => {
    setIsOpen(to !== 0);
    Animated.spring(x, { toValue: to, useNativeDriver: true, speed: 22, bounciness: 4 }).start();
  };

  // Rebuilt when the row opens/closes so handlers always see the current state.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderMove: (_, g) => {
          const base = isOpen ? -ACTION_W : 0;
          x.setValue(Math.min(0, Math.max(-ACTION_W * 1.4, base + g.dx)));
        },
        onPanResponderRelease: (_, g) => {
          const base = isOpen ? -ACTION_W : 0;
          const final = base + g.dx;
          if (final < -ACTION_W / 2) {
            if (!isOpen) haptic.soft();
            snap(-ACTION_W);
          } else snap(0);
        },
        onPanResponderTerminate: () => snap(isOpen ? -ACTION_W : 0),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snap only touches stable values
    [isOpen, x],
  );

  const confirmDelete = () => {
    haptic.warning();
    Alert.alert('Eliminar gasto', `¿Borrar "${expense.description}"? No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel', onPress: () => snap(0) },
      { text: 'Eliminar', style: 'destructive', onPress: () => deleteExpense(expense.id) },
    ]);
  };

  const meta = getCategory(expense.category);
  const payer = partner(expense.paidBy);
  const card = expense.cardId ? state.cards.find((c) => c.id === expense.cardId) : undefined;
  const method = expense.paymentMethod === 'credito' && card ? card.name.split(' ')[0] : PAYMENT_LABELS[expense.paymentMethod];
  const amount = expense.amount * share;

  return (
    <View style={styles.wrap}>
      <Pressable style={styles.action} onPress={confirmDelete} accessibilityLabel="Eliminar gasto">
        <Trash2 size={20} color={colors.red} />
        <Text style={styles.actionText}>Eliminar</Text>
      </Pressable>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <Pressable
          onPress={() => {
            if (isOpen) return snap(0);
            haptic.tap();
            onPress?.();
          }}
          onLongPress={confirmDelete}
          accessibilityRole="button"
          accessibilityLabel={`${expense.description}, ${formatMoney(amount)}, ${meta.label}, ${formatDateShort(expense.date)}${expense.isHormiga ? ", gasto hormiga" : ""}`}
          accessibilityHint="Tocá para editar. Mantené presionado para eliminar."
          accessibilityActions={[{ name: "delete", label: "Eliminar" }]}
          onAccessibilityAction={(e) => e.nativeEvent.actionName === "delete" && confirmDelete()}
          style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.card2 }]}
        >
          <CategoryIcon category={expense.category} />
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <View style={styles.titleLine}>
              <Text numberOfLines={1} style={styles.title}>
                {expense.description}
              </Text>
              {expense.isHormiga && <Bug size={13} color={colors.amber} strokeWidth={2.4} />}
            </View>
            <Text numberOfLines={1} style={styles.meta}>
              {meta.label} · {method}
              {expense.installments > 1 ? ` · ${expense.installments} cuotas` : ''}
              {expense.fixed ? (expense.endDate ? ' · Fijo (de baja)' : ' · Fijo') : ''} · {payer.avatar} {formatDateShort(expense.date)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', marginLeft: spacing.sm }}>
            <Text style={styles.amount}>-{formatMoney(amount)}</Text>
            {expense.installments > 1 && (
              <Text style={styles.sub}>{formatMoney(amount / expense.installments)}/mes</Text>
            )}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', marginBottom: 2 },
  action: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: ACTION_W,
    backgroundColor: colors.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    gap: 2,
  },
  actionText: { color: colors.red, fontSize: 11, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
  },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  meta: { color: colors.textMute, fontSize: 12.5, marginTop: 3, fontWeight: '500' },
  amount: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sub: { color: colors.textMute, fontSize: 11.5, marginTop: 2, fontVariant: ['tabular-nums'] },
});
