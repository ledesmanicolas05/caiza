import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { useSheets } from '../context/SheetsContext';
import { colors, radius, spacing, type } from '../theme';
import { monthCalendar } from '../utils/finance';
import { formatCompact, formatDateLong, formatMoney, MONTHS } from '../utils/format';
import { haptic } from '../utils/haptics';
import { ExpenseRow } from './ExpenseRow';
import { CardSheen, Chip, ScalePress } from './ui';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Heat scale from "poco" to "mucho": green → amber → red. */
const LEVELS = [
  { bg: 'rgba(16,185,129,0.22)', fg: colors.text },
  { bg: 'rgba(16,185,129,0.55)', fg: colors.text },
  { bg: '#FBBF24', fg: '#1A1405' },
  { bg: '#F87171', fg: '#1F0707' },
];

function levelFor(total: number, max: number): number {
  if (total <= 0 || max <= 0) return -1;
  // sqrt keeps one huge purchase from washing out every other day.
  const r = Math.sqrt(total / max);
  return r > 0.8 ? 3 : r > 0.6 ? 2 : r > 0.4 ? 1 : 0;
}

/** Month heatmap: each day colored by how much was spent; tap a day to see its expenses. */
export function SpendingCalendar() {
  const { state } = useFinance();
  const { openQuickAdd } = useSheets();
  const today = new Date();
  const [cursor, setCursor] = useState(() => ({ year: today.getFullYear(), month: today.getMonth() }));
  const [includeFixed, setIncludeFixed] = useState(false);
  const isCurrentMonth = cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const [selected, setSelected] = useState<number | undefined>(today.getDate());

  const cal = useMemo(
    () => monthCalendar(state, state.viewMode, cursor.year, cursor.month, includeFixed),
    [state, cursor, includeFixed],
  );

  const first = new Date(cursor.year, cursor.month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first weeks
  const total = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const move = (delta: number) => {
    haptic.tap();
    const d = new Date(cursor.year, cursor.month + delta, 1);
    if (d.getTime() > today.getTime()) return;
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    const goingToCurrent = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth();
    setSelected(goingToCurrent ? today.getDate() : undefined);
  };

  const elapsedDays = isCurrentMonth ? today.getDate() : total;
  const dayData = selected ? cal.days.get(selected) : undefined;
  const monthLabel = `${MONTHS[cursor.month].charAt(0).toUpperCase()}${MONTHS[cursor.month].slice(1)} ${cursor.year}`;

  return (
    <View>
      <View style={styles.card}>
        <CardSheen />
        <View style={styles.header}>
          <Pressable hitSlop={10} onPress={() => move(-1)} style={styles.navBtn} accessibilityLabel="Mes anterior">
            <ChevronLeft size={18} color={colors.text} strokeWidth={2.4} />
          </Pressable>
          <Text style={type.h2}>{monthLabel}</Text>
          <Pressable
            hitSlop={10}
            onPress={() => move(1)}
            style={[styles.navBtn, isCurrentMonth && { opacity: 0.3 }]}
            disabled={isCurrentMonth}
            accessibilityLabel="Mes siguiente"
          >
            <ChevronRight size={18} color={colors.text} strokeWidth={2.4} />
          </Pressable>
        </View>

        <View style={styles.row}>
          {WEEKDAYS.map((w, i) => (
            <View key={i} style={styles.cell}>
              <Text style={styles.weekday}>{w}</Text>
            </View>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, i) => {
            if (day === null) return <View key={`e${i}`} style={styles.cell} />;
            const d = cal.days.get(day);
            const level = levelFor(d?.total ?? 0, cal.max);
            const isToday = isCurrentMonth && day === today.getDate();
            const isFutureDay = isCurrentMonth && day > today.getDate();
            const isSelected = day === selected;
            const tone = level >= 0 ? LEVELS[level] : undefined;
            return (
              <View key={day} style={styles.cell}>
                <Pressable
                  disabled={isFutureDay}
                  onPress={() => {
                    haptic.tap();
                    setSelected(isSelected ? undefined : day);
                  }}
                  style={[
                    styles.day,
                    tone && { backgroundColor: tone.bg },
                    isFutureDay && { opacity: 0.3 },
                    isToday && styles.today,
                    isSelected && styles.selected,
                  ]}
                  accessibilityLabel={`${day}: ${d ? formatMoney(d.total) : 'sin gastos'}`}
                >
                  <Text style={[styles.dayText, tone && { color: tone.fg, fontWeight: '700' }]}>{day}</Text>
                  {d?.hasHormiga && <View style={[styles.antDot, level >= 2 && { backgroundColor: 'rgba(0,0,0,0.55)' }]} />}
                </Pressable>
              </View>
            );
          })}
        </View>

        <View style={styles.legend}>
          <Text style={styles.legendText}>Menos</Text>
          <View style={[styles.legendBox, { backgroundColor: colors.card2 }]} />
          {LEVELS.map((l, i) => (
            <View key={i} style={[styles.legendBox, { backgroundColor: l.bg }]} />
          ))}
          <Text style={styles.legendText}>Más</Text>
          <View style={{ flex: 1 }} />
          <View style={styles.antDotLegend} />
          <Text style={styles.legendText}>hormiga</Text>
        </View>

        <View style={styles.stats}>
          <Stat label="Total" value={formatCompact(cal.total)} />
          <Stat label="Promedio/día" value={formatCompact(cal.total / Math.max(1, elapsedDays))} />
          <Stat label="Días con gastos" value={`${cal.activeDays}/${elapsedDays}`} />
        </View>
        {cal.topDay !== undefined && (
          <ScalePress onPress={() => setSelected(cal.topDay)} style={styles.topDay}>
            <Flame size={15} color={colors.red} strokeWidth={2.4} />
            <Text style={styles.topDayText}>
              Día más caro: <Text style={{ fontWeight: '800' }}>{cal.topDay} de {MONTHS[cursor.month]}</Text> ·{' '}
              {formatMoney(cal.max)}
            </Text>
          </ScalePress>
        )}

        <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
          <Chip compact label="Incluir gastos fijos" selected={includeFixed} onPress={() => setIncludeFixed(!includeFixed)} />
        </View>
      </View>

      {selected !== undefined && (
        <View style={{ marginTop: spacing.md }}>
          <View style={styles.dayHeader}>
            <Text style={[type.body, { textTransform: 'capitalize' }]}>
              {formatDateLong(new Date(cursor.year, cursor.month, selected).toISOString())}
            </Text>
            <Text style={[type.body, { fontWeight: '800' }]}>{formatMoney(dayData?.total ?? 0)}</Text>
          </View>
          {!dayData && <Text style={[type.small, { paddingVertical: spacing.md }]}>Día sin gastos.</Text>}
          {dayData?.items.map(({ expense, amount }) => (
            <ExpenseRow key={expense.id} expense={expense} share={amount / expense.amount} onPress={() => openQuickAdd(expense)} />
          ))}
        </View>
      )}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 2.5, alignItems: 'center', justifyContent: 'center' },
  weekday: { color: colors.textMute, fontSize: 11, fontWeight: '700' },
  day: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: { color: colors.textDim, fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
  today: { borderWidth: 1.5, borderColor: colors.text },
  selected: { borderWidth: 2, borderColor: colors.greenBright },
  antDot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.amber },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.md },
  legendText: { color: colors.textMute, fontSize: 11, fontWeight: '600', marginHorizontal: 2 },
  legendBox: { width: 12, height: 12, borderRadius: 4 },
  antDotLegend: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.amber },
  stats: { flexDirection: 'row', marginTop: spacing.lg },
  statLabel: { color: colors.textMute, fontSize: 11.5, fontWeight: '600' },
  statValue: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 3, fontVariant: ['tabular-nums'] },
  topDay: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.redSoft },
  topDayText: { color: colors.text, fontSize: 13.5, flex: 1 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm, paddingHorizontal: 4 },
});
