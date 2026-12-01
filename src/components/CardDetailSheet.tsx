import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFinance } from '../context/FinanceContext';
import { colors, radius, spacing, type } from '../theme';
import { getCategory } from '../utils/categories';
import { cardUsage } from '../utils/finance';
import { formatDateShort, formatMoney, formatPercent, MONTHS } from '../utils/format';
import { BottomSheet } from './BottomSheet';
import { CategoryIcon } from './CategoryIcon';
import { usageColor } from './CreditCardVisual';
import { PrimaryButton, ProgressBar, Segmented } from './ui';

/** What exactly is occupying a card's limit right now, by purchase or by category. */
export function CardDetailSheet({
  cardId,
  onClose,
  onEdit,
}: {
  cardId?: string;
  onClose: () => void;
  onEdit: (cardId: string) => void;
}) {
  const { state } = useFinance();
  const [tab, setTab] = useState<'compras' | 'categorias'>('compras');
  const card = state.cards.find((c) => c.id === cardId);
  const usage = useMemo(() => (card ? cardUsage(state, card) : undefined), [state, card]);

  return (
    <BottomSheet visible={!!cardId && !!card} onClose={onClose} title={card?.name} subtitle="Qué está ocupando el límite ahora" tall>
      {usage && card && (
        <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}>
          <View style={styles.summary}>
            <View style={{ flex: 1 }}>
              <Text style={type.tiny}>OCUPADO</Text>
              <Text style={[styles.big, { color: usageColor(usage.pct) }]}>{formatMoney(usage.used)}</Text>
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={type.tiny}>DISPONIBLE</Text>
              <Text style={styles.big}>{formatMoney(usage.available)}</Text>
            </View>
          </View>
          <ProgressBar value={usage.pct} color={usageColor(usage.pct)} height={10} />
          <Text style={[type.small, { marginTop: spacing.sm }]}>
            {formatPercent(usage.pct)} de {formatMoney(card.limit)} · En {MONTHS[(new Date().getMonth() + 1) % 12]} pagás {formatMoney(usage.nextStatement)}
          </Text>

          <Segmented
            style={{ marginTop: spacing.xl, marginBottom: spacing.lg }}
            options={[
              { key: 'compras', label: 'Por compra' },
              { key: 'categorias', label: 'Por categoría' },
            ]}
            value={tab}
            onChange={setTab}
          />

          {usage.items.length === 0 && <Text style={type.small}>Nada ocupa esta tarjeta ahora mismo. 🎉</Text>}

          {tab === 'compras'
            ? usage.items.map(({ expense, status }) => (
                <View key={expense.id} style={styles.item}>
                  <CategoryIcon category={expense.category} size={38} />
                  <View style={{ flex: 1, marginLeft: spacing.md }}>
                    <Text style={styles.itemTitle} numberOfLines={1}>
                      {expense.description}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {expense.fixed
                        ? 'Débito automático mensual'
                        : expense.installments > 1
                          ? `${status.paid}/${expense.installments} cuotas pagas · ${formatMoney(status.perInstallment)}/mes`
                          : `1 pago · ${formatDateShort(expense.date)}`}
                    </Text>
                    {expense.installments > 1 && !expense.fixed && (
                      <View style={{ marginTop: 6 }}>
                        <ProgressBar value={status.paid / expense.installments} color={colors.blue} height={4} />
                      </View>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end', marginLeft: spacing.sm }}>
                    <Text style={styles.itemAmount}>{formatMoney(status.remainingAmount)}</Text>
                    <Text style={styles.itemMeta}>{formatPercent(status.remainingAmount / card.limit)} del límite</Text>
                  </View>
                </View>
              ))
            : usage.byCategory.map((c) => {
                const meta = getCategory(c.category);
                return (
                  <View key={c.category} style={{ marginBottom: spacing.lg }}>
                    <View style={styles.catRow}>
                      <CategoryIcon category={c.category} size={30} />
                      <Text style={[styles.itemTitle, { flex: 1, marginLeft: spacing.sm }]}>{meta.label}</Text>
                      <Text style={styles.itemAmount}>{formatMoney(c.amount)}</Text>
                    </View>
                    <View style={{ marginTop: 8 }}>
                      <ProgressBar value={usage.used > 0 ? c.amount / usage.used : 0} color={meta.color} height={6} />
                    </View>
                  </View>
                );
              })}

          <PrimaryButton label="Editar tarjeta" tone="ghost" onPress={() => onEdit(card.id)} style={{ marginTop: spacing.xl }} />
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', marginBottom: spacing.md },
  big: { color: colors.text, fontSize: 26, fontWeight: '700', letterSpacing: -0.8, marginTop: 4, fontVariant: ['tabular-nums'] },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.card2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  itemMeta: { color: colors.textMute, fontSize: 12, marginTop: 3, fontWeight: '500' },
  itemAmount: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  catRow: { flexDirection: 'row', alignItems: 'center' },
});
