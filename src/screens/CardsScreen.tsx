import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Banknote, CreditCard, Landmark, Plus } from 'lucide-react-native';
import { CreditCardVisual, usageColor } from '../components/CreditCardVisual';
import { ProgressBar, ScalePress, SectionHeader, Surface } from '../components/ui';
import { useFinance } from '../context/FinanceContext';
import { useSheets } from '../context/SheetsContext';
import { colors, DOCK_SPACE, radius, spacing, type } from '../theme';
import type { PaymentMethod } from '../types';
import { PAYMENT_LONG } from '../utils/categories';
import { addMonths, allCardUsage, cardBills, monthSummary } from '../utils/finance';
import { formatMoney, formatPercent, MONTHS, MONTHS_SHORT } from '../utils/format';

const METHOD_ICON: Record<PaymentMethod, typeof CreditCard> = {
  credito: CreditCard,
  debito: Landmark,
  efectivo: Banknote,
};

export function CardsScreen({ onAddCard }: { onAddCard: () => void }) {
  const insets = useSafeAreaInsets();
  const { state, partner } = useFinance();
  const { openCardDetail } = useSheets();
  const usages = useMemo(() => allCardUsage(state), [state]);
  const s = useMemo(() => monthSummary(state, state.viewMode), [state]);

  const totalLimit = usages.reduce((a, u) => a + u.card.limit, 0);
  const totalUsed = usages.reduce((a, u) => a + u.used, 0);
  const totalPct = totalLimit > 0 ? totalUsed / totalLimit : 0;
  const methodTotal = s.byMethod.credito + s.byMethod.debito + s.byMethod.efectivo;
  const now = new Date();
  const nextMonth = addMonths(now, 1);
  const upcoming = useMemo(() => cardBills(state, addMonths(new Date(), 1)), [state]);
  const current = useMemo(() => cardBills(state, new Date()), [state]);

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.xl, paddingBottom: DOCK_SPACE + insets.bottom }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={type.title}>Tarjetas</Text>
        <ScalePress onPress={onAddCard} style={styles.addBtn} accessibilityLabel="Agregar tarjeta">
          <Plus size={20} color={colors.bg} strokeWidth={2.8} />
        </ScalePress>
      </View>

      {usages.length > 0 && (
        <Surface style={{ marginBottom: spacing.lg }} accent={colors.violet}>
          <Text style={type.tiny}>A PAGAR EN {MONTHS[nextMonth.getMonth()].toUpperCase()}</Text>
          <Text style={[styles.total, { marginVertical: spacing.sm }]}>{formatMoney(upcoming.total)}</Text>
          {upcoming.bills.map((b) => (
            <View key={b.card.id} style={styles.billRow}>
              <Text style={type.small}>
                {b.card.name} · vence el {b.dueDate.getDate()} {MONTHS_SHORT[b.dueDate.getMonth()]}
              </Text>
              <Text style={[type.small, styles.billAmount]}>{formatMoney(b.amount)}</Text>
            </View>
          ))}
          {upcoming.bills.length === 0 && <Text style={type.small}>Por ahora no hay nada en el próximo resumen.</Text>}
          <Text style={[type.small, { marginTop: spacing.sm, color: colors.textMute }]}>
            Este mes ({MONTHS[now.getMonth()]}): {formatMoney(current.total)}. Lo que compren antes del cierre se suma a {MONTHS[nextMonth.getMonth()]}.
          </Text>
        </Surface>
      )}

      {usages.length > 0 && (
        <Surface style={{ marginBottom: spacing.lg }}>
          <Text style={type.tiny}>LÍMITE TOTAL OCUPADO</Text>
          <View style={styles.totalRow}>
            <Text style={[styles.total, { color: usageColor(totalPct) }]}>{formatMoney(totalUsed)}</Text>
            <Text style={type.small}>de {formatMoney(totalLimit)}</Text>
          </View>
          <ProgressBar value={totalPct} color={usageColor(totalPct)} height={10} />
          <Text style={[type.small, { marginTop: spacing.sm }]}>
            {formatPercent(totalPct)} usado · {formatMoney(totalLimit - totalUsed)} disponible entre todas
          </Text>
        </Surface>
      )}

      <View style={{ gap: spacing.lg }}>
        {usages.map((u) => (
          <CreditCardVisual key={u.card.id} usage={u} ownerName={partner(u.card.ownerId).name} onPress={() => openCardDetail(u.card.id)} />
        ))}
      </View>

      {usages.length === 0 && (
        <ScalePress onPress={onAddCard} style={styles.empty}>
          <CreditCard size={28} color={colors.textMute} />
          <Text style={[type.body, { marginTop: spacing.md }]}>Agregá su primera tarjeta</Text>
          <Text style={[type.small, { marginTop: 4, textAlign: 'center' }]}>
            Cargá el límite actual y los días de cierre para seguir las cuotas en tiempo real.
          </Text>
        </ScalePress>
      )}

      <SectionHeader title="Medios de pago del mes" />
      <Surface>
        {(['credito', 'debito', 'efectivo'] as PaymentMethod[]).map((m, idx) => {
          const Icon = METHOD_ICON[m];
          const value = s.byMethod[m];
          const pct = methodTotal > 0 ? value / methodTotal : 0;
          return (
            <View key={m} style={[styles.methodRow, idx > 0 && { marginTop: spacing.lg }]}>
              <View style={styles.methodIcon}>
                <Icon size={18} color={colors.text} strokeWidth={2.2} />
              </View>
              <View style={{ flex: 1, marginLeft: spacing.md }}>
                <View style={styles.methodTop}>
                  <Text style={type.body}>{PAYMENT_LONG[m]}</Text>
                  <Text style={[type.body, { fontWeight: '700' }]}>{formatMoney(value)}</Text>
                </View>
                <View style={{ marginTop: 6 }}>
                  <ProgressBar value={pct} color={m === 'credito' ? colors.violet : m === 'debito' ? colors.blue : colors.green} height={5} />
                </View>
              </View>
            </View>
          );
        })}
      </Surface>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginVertical: spacing.sm },
  total: { fontSize: 30, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  empty: {
    alignItems: 'center',
    padding: spacing.xxl,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  billAmount: { color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  methodRow: { flexDirection: 'row', alignItems: 'center' },
  methodIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodTop: { flexDirection: 'row', justifyContent: 'space-between' },
});
