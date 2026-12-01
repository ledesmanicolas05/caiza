import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors, radius, spacing } from '../theme';
import type { CardBrand } from '../types';
import type { CardUsage } from '../utils/finance';
import { formatMoney, formatPercent } from '../utils/format';
import { ProgressBar, ScalePress } from './ui';

function BrandMark({ brand }: { brand: CardBrand }) {
  if (brand === 'mastercard') {
    return (
      <Svg width={38} height={24} viewBox="0 0 38 24">
        <Circle cx={13} cy={12} r={10} fill="#EB001B" opacity={0.9} />
        <Circle cx={25} cy={12} r={10} fill="#F79E1B" opacity={0.9} />
      </Svg>
    );
  }
  return <Text style={styles.brandText}>{brand === 'visa' ? 'VISA' : 'AMEX'}</Text>;
}

export function usageColor(pct: number): string {
  return pct > 0.85 ? colors.red : pct > 0.6 ? colors.amber : colors.green;
}

/** Card face plus live occupied / available limit. */
export function CreditCardVisual({ usage, onPress, ownerName }: { usage: CardUsage; onPress?: () => void; ownerName: string }) {
  const { card, used, available, pct } = usage;
  const tone = usageColor(pct);
  return (
    <ScalePress onPress={onPress} scaleTo={0.98} style={styles.wrap}>
      <View style={styles.face}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id={`g-${card.id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={card.color} stopOpacity={1} />
              <Stop offset="1" stopColor="#0E0E10" stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#g-${card.id})`} />
          <Circle cx="88%" cy="-10%" r="120" fill="rgba(255,255,255,0.05)" />
        </Svg>
        <View style={styles.faceTop}>
          <Text style={styles.cardName}>{card.name}</Text>
          <BrandMark brand={card.brand} />
        </View>
        <Text style={styles.digits}>•••• {card.lastDigits || '0000'}</Text>
        <View style={styles.faceBottom}>
          <Text style={styles.faceMeta}>{ownerName}</Text>
          <Text style={styles.faceMeta}>
            Cierra {card.closingDay} · Vence {card.dueDay}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.statRow}>
          <View>
            <Text style={styles.statLabel}>LÍMITE OCUPADO</Text>
            <Text style={[styles.statValue, { color: tone }]}>{formatMoney(used)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.statLabel}>DISPONIBLE</Text>
            <Text style={styles.statValue}>{formatMoney(available)}</Text>
          </View>
        </View>
        <View style={{ marginTop: spacing.md }}>
          <ProgressBar value={pct} color={tone} height={10} />
        </View>
        <View style={[styles.statRow, { marginTop: spacing.sm }]}>
          <Text style={styles.small}>{formatPercent(pct)} usado</Text>
          <Text style={styles.small}>Límite actual {formatMoney(card.limit)}</Text>
        </View>
      </View>
    </ScalePress>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  face: { height: 168, padding: spacing.lg, justifyContent: 'space-between', overflow: 'hidden' },
  faceTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: { color: '#fff', fontSize: 16, fontWeight: '700' },
  brandText: { color: '#fff', fontSize: 18, fontWeight: '900', fontStyle: 'italic', letterSpacing: 1 },
  digits: { color: 'rgba(255,255,255,0.85)', fontSize: 18, letterSpacing: 2, fontWeight: '600', fontVariant: ['tabular-nums'] },
  faceBottom: { flexDirection: 'row', justifyContent: 'space-between' },
  faceMeta: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  stats: { padding: spacing.lg },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  statLabel: { color: colors.textMute, fontSize: 10.5, fontWeight: '700', letterSpacing: 0.8 },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '700', marginTop: 4, fontVariant: ['tabular-nums'], letterSpacing: -0.4 },
  small: { color: colors.textMute, fontSize: 12, fontWeight: '500' },
});
