import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bug, CalendarRange, ChevronRight, CreditCard, Repeat, Sun } from 'lucide-react-native';
import { usageColor } from '../components/CreditCardVisual';
import { EmptyState } from '../components/EmptyState';
import { ExpenseRow } from '../components/ExpenseRow';
import { ContributionSheet, GoalCard, GoalFormSheet } from '../components/Goals';
import { KaisaWidget } from '../components/KaisaWidget';
import { CardSheen, ProgressBar, ScalePress, SectionHeader, Surface } from '../components/ui';
import { ViewToggle } from '../components/ViewToggle';
import { useFinance } from '../context/FinanceContext';
import { useSheets } from '../context/SheetsContext';
import { colors, DOCK_SPACE, radius, spacing, type } from '../theme';
import type { Horizon, MovementsPreset, TabKey } from '../types';
import {
  allCardUsage,
  expensesForView,
  hormigaStats,
  incomeRatio,
  isFuture,
  addMonths,
  cardBills,
  cardLookup,
  monthImpact,
  monthSummary,
  shareFactor,
} from '../utils/finance';
import { formatCompact, formatMoney, formatPercent, isSameMonth, MONTHS_SHORT, monthTitle } from '../utils/format';

const BREAKDOWN_COLORS = { fixed: colors.violet, variable: colors.blue, reserve: colors.amber };

export function HomeScreen({
  onNavigate,
  onOpenMovements,
}: {
  onNavigate: (tab: TabKey) => void;
  onOpenMovements: (preset: MovementsPreset) => void;
}) {
  const insets = useSafeAreaInsets();
  const { state, partner } = useFinance();
  const { openQuickAdd } = useSheets();
  const view = state.viewMode;
  // `session` changes on every open so each sheet remounts with fresh form state.
  const [contribution, setContribution] = useState<{ open: boolean; goalId?: string; session: number }>({ open: false, session: 0 });
  const [goalForm, setGoalForm] = useState<{ open: boolean; id?: string; session: number }>({ open: false, session: 0 });
  const openGoalForm = (id?: string) => setGoalForm((f) => ({ open: true, id, session: f.session + 1 }));

  const now = new Date();
  const s = useMemo(() => monthSummary(state, view), [state, view]);
  const hormiga = useMemo(() => hormigaStats(state, view), [state, view]);
  const cards = useMemo(() => allCardUsage(state), [state]);
  const ratio = incomeRatio(state);
  const [p1, p2] = state.partners;

  const recent = useMemo(
    () => expensesForView(state, view).filter((e) => !isFuture(e) && !e.fixed).slice(0, 5),
    [state, view],
  );

  // Totals per time horizon, for the current view.
  const horizons = useMemo(() => {
    const totals: Record<Horizon, number> = { diario: 0, mensual: 0, anual: 0 };
    const cardOf = cardLookup(state);
    for (const e of state.expenses) {
      const share = shareFactor(e, view, ratio);
      if (share <= 0) continue;
      if (e.horizon === 'anual') totals.anual += e.amount * share;
      else if (e.horizon === 'mensual') totals.mensual += monthImpact(e, now, cardOf(e)) * share;
      else if (isSameMonth(new Date(e.date), now)) totals.diario += e.amount * share;
    }
    return totals;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, view]);

  const nextMonth = addMonths(now, 1);
  const nextBill = useMemo(() => cardBills(state, addMonths(new Date(), 1)).total, [state]);
  const cardsUsed = cards.reduce((a, u) => a + u.used, 0);
  const cardsLimit = cards.reduce((a, u) => a + u.card.limit, 0);
  const cardsPct = cardsLimit > 0 ? cardsUsed / cardsLimit : 0;
  const cardsAlert = cards.filter((u) => u.pct > 0.6).length;

  const income = Math.max(s.income, 1);
  const segments = [
    { key: 'fixed', label: 'Fijos y cuotas', value: s.fixed, color: BREAKDOWN_COLORS.fixed },
    { key: 'variable', label: 'Variables', value: s.variable, color: BREAKDOWN_COLORS.variable },
    { key: 'reserve', label: 'Reserva anual', value: s.annualReserve, color: BREAKDOWN_COLORS.reserve },
  ];
  const greeting = view === 'pareja' ? `${p1.name} y ${p2.name}` : partner(view).name;

  return (
    <>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.xl, paddingBottom: DOCK_SPACE + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Text style={type.tiny}>{monthTitle(now).toUpperCase()}</Text>
        <Text style={[type.title, { marginTop: 4, marginBottom: spacing.lg }]}>Hola, {greeting}</Text>
        <ViewToggle />

        {/* Hero: available this month + where the money goes */}
        <Surface style={styles.hero} accent={colors.green}>
          <View style={styles.rowBetween}>
            <Text style={type.small}>Disponible este mes</Text>
            <View style={[styles.pill, { backgroundColor: s.free >= 0 ? colors.greenSoft : colors.redSoft }]}>
              <Text style={[styles.pillText, { color: s.free >= 0 ? colors.green : colors.red }]}>
                {s.free >= 0 ? `${formatPercent(s.savingsRate)} libre` : 'En rojo'}
              </Text>
            </View>
          </View>
          <Text style={[type.hero, { marginTop: 6, color: s.free >= 0 ? colors.text : colors.red }]}>{formatMoney(s.free)}</Text>

          <View style={styles.stack}>
            {segments.map((seg) => (
              <View key={seg.key} style={{ flex: Math.max(0.0001, seg.value / income), backgroundColor: seg.color }} />
            ))}
            <View style={{ flex: Math.max(0.0001, Math.max(0, s.free) / income), backgroundColor: 'rgba(255,255,255,0.06)' }} />
          </View>

          <View style={styles.legend}>
            {segments.map((seg) => (
              <View key={seg.key} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                <View>
                  <Text style={styles.legendLabel}>{seg.label}</Text>
                  <Text style={styles.legendValue}>{formatCompact(seg.value)}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.heroFooter}>
            <Text style={type.small}>Ingresos {formatMoney(s.income)}</Text>
            <Text style={type.small}>Salidas {formatMoney(s.totalOut)}</Text>
          </View>
        </Surface>

        {/* Kaisa */}
        <View style={{ marginTop: spacing.md }}>
          <KaisaWidget />
        </View>

        {/* Quick tiles */}
        <View style={styles.tiles}>
          <ScalePress style={styles.tile} scaleTo={0.97} onPress={() => onOpenMovements({ mode: 'lista', hormiga: true })}>
            <CardSheen accent={colors.amber} />
            <View style={styles.tileTop}>
              <IconBox color={colors.amber}>
                <Bug size={17} color={colors.amber} strokeWidth={2.3} />
              </IconBox>
              <ChevronRight size={16} color={colors.textMute} />
            </View>
            <Text style={styles.tileLabel}>Gastos hormiga</Text>
            <Text style={styles.tileValue}>{formatMoney(hormiga.month)}</Text>
            <Text style={styles.tileSub}>≈ {formatCompact(hormiga.yearProjection)} al año</Text>
            <Text style={styles.tileSub}>Hoy {formatMoney(hormiga.today)}</Text>
          </ScalePress>

          <ScalePress style={styles.tile} scaleTo={0.97} onPress={() => onNavigate('tarjetas')}>
            <CardSheen accent={colors.violet} />
            <View style={styles.tileTop}>
              <IconBox color={colors.violet}>
                <CreditCard size={17} color={colors.violet} strokeWidth={2.3} />
              </IconBox>
              {cardsAlert > 0 ? (
                <View style={[styles.pill, { backgroundColor: colors.amberSoft }]}>
                  <Text style={[styles.pillText, { color: colors.amber }]}>{cardsAlert} en alerta</Text>
                </View>
              ) : (
                <ChevronRight size={16} color={colors.textMute} />
              )}
            </View>
            <Text style={styles.tileLabel}>Tarjetas</Text>
            <Text style={[styles.tileValue, { color: usageColor(cardsPct) }]}>{formatPercent(cardsPct)} usado</Text>
            <View style={{ marginVertical: 6 }}>
              <ProgressBar value={cardsPct} color={usageColor(cardsPct)} height={5} />
            </View>
            <Text style={styles.tileSub}>Disponible {formatCompact(cardsLimit - cardsUsed)}</Text>
            <Text style={styles.tileSub}>En {MONTHS_SHORT[nextMonth.getMonth()]} pagás {formatCompact(nextBill)}</Text>
          </ScalePress>
        </View>
        <Text style={styles.hormigaNote}>
          Al ritmo de los últimos 30 días, sus gastos hormiga suman <Text style={{ color: colors.amber, fontWeight: '700' }}>{formatMoney(hormiga.yearProjection)}</Text> al año.
        </Text>

        {/* Horizons */}
        <SectionHeader title="Por horizonte" action="Calendario" onAction={() => onOpenMovements({ mode: 'calendario' })} />
        <Surface style={{ paddingVertical: spacing.xs }}>
          <HorizonRow
            icon={<Sun size={17} color={colors.blue} strokeWidth={2.3} />}
            color={colors.blue}
            label="Diarios"
            sub="Gastado este mes"
            value={formatMoney(horizons.diario)}
            onPress={() => onOpenMovements({ mode: 'lista', horizon: 'diario' })}
          />
          <HorizonRow
            icon={<Repeat size={17} color={colors.violet} strokeWidth={2.3} />}
            color={colors.violet}
            label="Mensuales"
            sub="Fijos, variables y cuotas del mes"
            value={formatMoney(horizons.mensual)}
            onPress={() => onOpenMovements({ mode: 'lista', horizon: 'mensual' })}
            divider
          />
          <HorizonRow
            icon={<CalendarRange size={17} color={colors.amber} strokeWidth={2.3} />}
            color={colors.amber}
            label="Anuales"
            sub={`Reservar ${formatMoney(horizons.anual / 12)} por mes`}
            value={formatMoney(horizons.anual)}
            onPress={() => onOpenMovements({ mode: 'lista', horizon: 'anual' })}
            divider
          />
        </Surface>

        {/* Goals */}
        <SectionHeader title="Metas en pareja" action="Nueva meta" onAction={() => openGoalForm()} />
        {state.goals.map((g) => (
          <GoalCard
            key={g.id}
            goal={g}
            view={view}
            onContribute={() => setContribution((c) => ({ open: true, goalId: g.id, session: c.session + 1 }))}
            onEdit={() => openGoalForm(g.id)}
          />
        ))}
        {state.goals.length === 0 && (
          <Surface>
            <EmptyState
              mood="saving"
              title="Todavía no hay metas"
              message="Ahorren juntos para algo: vacaciones, un fondo de emergencia, la mudanza…"
              actionLabel="Crear la primera meta"
              onAction={() => openGoalForm()}
            />
          </Surface>
        )}

        {/* Recent activity */}
        <SectionHeader title="Últimos movimientos" action="Ver todos" onAction={() => onOpenMovements({ mode: 'lista' })} />
        <Surface style={{ padding: spacing.xs }}>
          {recent.length === 0 && (
            <EmptyState
              title="Sin movimientos este mes"
              message="Cargá el primer gasto con el botón + de abajo."
              actionLabel="Registrar un gasto"
              onAction={() => openQuickAdd()}
            />
          )}
          {recent.map((e) => (
            <ExpenseRow key={e.id} expense={e} share={shareFactor(e, view, ratio)} onPress={() => openQuickAdd(e)} />
          ))}
        </Surface>
      </ScrollView>

      <ContributionSheet
        key={`contrib-${contribution.session}`}
        visible={contribution.open}
        goalId={contribution.goalId}
        onClose={() => setContribution((c) => ({ ...c, open: false }))}
      />
      <GoalFormSheet
        key={`goal-${goalForm.session}`}
        visible={goalForm.open}
        goalId={goalForm.id}
        onClose={() => setGoalForm((f) => ({ ...f, open: false }))}
      />
    </>
  );
}

function IconBox({ color, children }: { color: string; children: React.ReactNode }) {
  return <View style={[styles.iconBox, { backgroundColor: `${color}1F` }]}>{children}</View>;
}

function HorizonRow({
  icon,
  color,
  label,
  sub,
  value,
  onPress,
  divider,
}: {
  icon: React.ReactNode;
  color: string;
  label: string;
  sub: string;
  value: string;
  onPress: () => void;
  divider?: boolean;
}) {
  return (
    <ScalePress onPress={onPress} scaleTo={0.98} style={[styles.horizonRow, divider && styles.divider]}>
      <IconBox color={color}>{icon}</IconBox>
      <View style={{ flex: 1, marginLeft: spacing.md }}>
        <Text style={type.body}>{label}</Text>
        <Text style={[type.small, { marginTop: 2, fontSize: 12.5 }]}>{sub}</Text>
      </View>
      <Text style={styles.horizonValue}>{value}</Text>
      <ChevronRight size={16} color={colors.textMute} style={{ marginLeft: 6 }} />
    </ScalePress>
  );
}

const styles = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hero: { marginTop: spacing.lg, paddingVertical: spacing.xl, paddingHorizontal: spacing.xl },
  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  pillText: { fontSize: 11.5, fontWeight: '700' },
  stack: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2, marginTop: spacing.lg },
  legend: { flexDirection: 'row', marginTop: spacing.md, gap: spacing.sm },
  legendItem: { flex: 1, flexDirection: 'row', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  legendLabel: { color: colors.textMute, fontSize: 11.5, fontWeight: '600' },
  legendValue: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'] },
  heroFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tiles: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  tile: {
    overflow: 'hidden',
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  tileLabel: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  tileValue: { color: colors.text, fontSize: 20, fontWeight: '700', letterSpacing: -0.5, marginTop: 4, fontVariant: ['tabular-nums'] },
  tileSub: { color: colors.textMute, fontSize: 12, fontWeight: '500', marginTop: 3 },
  hormigaNote: { color: colors.textMute, fontSize: 12.5, marginTop: spacing.sm, marginHorizontal: 4, lineHeight: 18 },
  iconBox: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  horizonRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  horizonValue: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
