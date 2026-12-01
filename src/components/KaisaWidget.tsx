import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { useSheets } from '../context/SheetsContext';
import { colors, radius, spacing, type } from '../theme';
import type { InsightKind } from '../types';
import { diagnose, KAISA_PROMPTS } from '../utils/kaisa';
import { KaisaAvatar } from './KaisaAvatar';
import { CardSheen, Chip, ScalePress } from './ui';

const KIND_META: Record<InsightKind, { label: string; color: string; bg: string }> = {
  demas: { label: 'DE MÁS', color: colors.red, bg: colors.redSoft },
  demenos: { label: 'DE MENOS', color: colors.amber, bg: colors.amberSoft },
  bien: { label: 'BIEN', color: colors.green, bg: colors.greenSoft },
};

/** Home card: Kaisa's mood, health score and the top two diagnostics. */
export function KaisaWidget() {
  const { state } = useFinance();
  const { openKaisa } = useSheets();
  const d = useMemo(() => diagnose(state), [state]);
  const top = d.insights.slice(0, 2);
  const scoreColor = d.score >= 65 ? colors.green : d.score >= 45 ? colors.amber : colors.red;

  return (
    // The card is a plain container: the summary and each prompt chip are separate,
    // non-nested touch targets so a tap never triggers two actions.
    <View style={styles.card}>
      <CardSheen accent={colors.green} />
      <ScalePress
        onPress={() => openKaisa()}
        scaleTo={0.98}
        accessibilityLabel={`Kaisa, salud financiera ${d.score} de 100. ${d.headline}`}
        accessibilityHint="Abre el chat con Kaisa"
      >
      <View style={styles.header}>
        <KaisaAvatar mood={d.mood} size={62} />
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <View style={styles.titleRow}>
            <Text style={type.h2}>Kaisa</Text>
            <View style={[styles.score, { backgroundColor: `${scoreColor}22` }]}>
              <Text style={[styles.scoreText, { color: scoreColor }]}>{d.score}/100</Text>
            </View>
          </View>
          <Text style={[type.small, { marginTop: 3 }]} numberOfLines={2}>
            {d.headline}
          </Text>
        </View>
        <ChevronRight size={20} color={colors.textMute} />
      </View>

      {top.map((i) => {
        const k = KIND_META[i.kind];
        return (
          <View key={i.id} style={styles.insight}>
            <View style={[styles.badge, { backgroundColor: k.bg }]}>
              <Text style={[styles.badgeText, { color: k.color }]}>{k.label}</Text>
            </View>
            <Text style={styles.insightText} numberOfLines={2}>
              {i.title}
            </Text>
          </View>
        );
      })}
      </ScalePress>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, marginTop: spacing.md }}>
        {KAISA_PROMPTS.slice(0, 3).map((p) => (
          <Chip key={p} label={p} compact onPress={() => openKaisa(p)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.16)',
    padding: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  score: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  scoreText: { fontSize: 12, fontWeight: '700' },
  insight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  insightText: { color: colors.text, fontSize: 14, fontWeight: '500', flex: 1 },
});
