import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { colors, radius, spacing, type } from '../theme';
import { isSameDay, monthIndex, MONTHS } from '../utils/format';
import { haptic } from '../utils/haptics';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Weeks of a month, Monday first; `null` pads days outside the month. */
export function buildMonthGrid(year: number, month: number): (number | null)[][] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const total = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Compact inline calendar for bottom sheets. Picking a day keeps the current time of day. */
export function DatePicker({ value, onChange, maxDate }: { value: Date; onChange: (d: Date) => void; maxDate?: Date }) {
  const [cursor, setCursor] = useState({ year: value.getFullYear(), month: value.getMonth() });
  const today = new Date();
  const canGoNext = !maxDate || monthIndex(new Date(cursor.year, cursor.month, 1)) < monthIndex(maxDate);
  const label = `${MONTHS[cursor.month].charAt(0).toUpperCase()}${MONTHS[cursor.month].slice(1)} ${cursor.year}`;

  const move = (delta: number) => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    haptic.tap();
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" hitSlop={10} onPress={() => move(-1)} style={styles.nav}>
          <ChevronLeft size={18} color={colors.text} strokeWidth={2.4} />
        </Pressable>
        <Text style={type.body}>{label}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          accessibilityState={{ disabled: !canGoNext }}
          disabled={!canGoNext}
          hitSlop={10}
          onPress={() => move(1)}
          style={[styles.nav, !canGoNext && { opacity: 0.3 }]}
        >
          <ChevronRight size={18} color={colors.text} strokeWidth={2.4} />
        </Pressable>
      </View>

      <View style={styles.row}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>
      {buildMonthGrid(cursor.year, cursor.month).map((week, wi) => (
        <View key={wi} style={styles.row}>
          {week.map((day, di) => {
            if (day === null) return <View key={di} style={styles.cell} />;
            const date = new Date(cursor.year, cursor.month, day, value.getHours(), value.getMinutes());
            const disabled = !!maxDate && date.getTime() > maxDate.getTime();
            const selected = isSameDay(date, value);
            const isToday = isSameDay(date, today);
            return (
              <Pressable
                key={di}
                accessibilityRole="button"
                accessibilityLabel={`${day} de ${MONTHS[cursor.month]}`}
                accessibilityState={{ disabled, selected }}
                disabled={disabled}
                onPress={() => {
                  haptic.tap();
                  onChange(date);
                }}
                style={styles.cell}
              >
                <View style={[styles.day, isToday && styles.today, selected && styles.selected]}>
                  <Text style={[styles.dayText, disabled && { color: colors.textMute, opacity: 0.5 }, selected && styles.selectedText]}>
                    {day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  nav: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.card2, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: colors.textMute, fontSize: 11, fontWeight: '700', paddingVertical: 4 },
  cell: { flex: 1, aspectRatio: 1, padding: 2 },
  day: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: colors.borderStrong },
  selected: { backgroundColor: colors.green },
  dayText: { color: colors.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  selectedText: { color: '#04130D', fontWeight: '800' },
});
