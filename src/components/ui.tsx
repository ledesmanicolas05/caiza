import React, { useEffect, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors, radius, spacing, type } from '../theme';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { haptic } from '../utils/haptics';

// ---------- Surface ----------

/**
 * Soft top-lit sheen for cards: a faint light gradient that fades out halfway down,
 * plus an optional colored glow in the top-right corner for feature cards.
 * Place it as the first child of a card with overflow hidden.
 */
export function CardSheen({ accent }: { accent?: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.05} />
          <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        {accent ? (
          <RadialGradient id="glow" cx="100%" cy="0%" r="75%">
            <Stop offset="0" stopColor={accent} stopOpacity={0.16} />
            <Stop offset="1" stopColor={accent} stopOpacity={0} />
          </RadialGradient>
        ) : null}
      </Defs>
      <Rect width="100%" height="100%" fill="url(#sheen)" />
      {accent ? <Rect width="100%" height="100%" fill="url(#glow)" /> : null}
    </Svg>
  );
}

export function Surface({
  children,
  style,
  elevated,
  accent,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  elevated?: boolean;
  /** Color for a subtle corner glow (feature cards). */
  accent?: string;
}) {
  return (
    <View style={[styles.surface, elevated && { backgroundColor: colors.card2 }, style]}>
      <CardSheen accent={accent} />
      {children}
    </View>
  );
}

// ---------- Pressable with spring scale ----------

const OUTER_KEYS = [
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
] as const;

export function ScalePress({
  children,
  style,
  onPress,
  scaleTo = 0.96,
  haptics = true,
  ...rest
}: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; haptics?: boolean; children: React.ReactNode }) {
  const scale = useState(() => new Animated.Value(1))[0];
  const reduced = useReducedMotion();
  const to = (v: number) => {
    if (reduced) return;
    Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  };
  // Layout props (flex, width, margins…) must live on the outer Pressable, otherwise
  // e.g. two cards with flex: 1 in a row don't share the width.
  const flat = StyleSheet.flatten(style) ?? {};
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = { ...flat };
  for (const k of OUTER_KEYS) {
    if (flat[k] !== undefined) {
      outer[k] = flat[k];
      delete inner[k];
    }
  }
  if (outer.flex !== undefined || outer.width !== undefined) inner.flexGrow = 1;
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={outer as ViewStyle}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      onPress={(e) => {
        if (haptics) haptic.tap();
        onPress?.(e);
      }}
    >
      <Animated.View style={[inner as ViewStyle, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

// ---------- Chip ----------

export function Chip({
  label,
  selected,
  onPress,
  icon,
  tint,
  compact,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: React.ReactNode;
  tint?: string;
  compact?: boolean;
}) {
  const active = tint ?? colors.text;
  return (
    <ScalePress
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      // Compact chips are ~32pt tall: extend the touch area to the 44pt minimum.
      hitSlop={compact ? { top: 6, bottom: 6, left: 2, right: 2 } : 2}
      style={[
        styles.chip,
        compact && { paddingVertical: 7, paddingHorizontal: 12 },
        selected && { backgroundColor: tint ? `${tint}26` : colors.text, borderColor: tint ?? colors.text },
      ]}
    >
      {icon}
      <Text
        style={[
          styles.chipText,
          selected && { color: tint ? active : colors.bg },
          compact && { fontSize: 13 },
        ]}
      >
        {label}
      </Text>
    </ScalePress>
  );
}

// ---------- Segmented control ----------

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useState(() => new Animated.Value(index))[0];
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) x.setValue(index);
    else Animated.spring(x, { toValue: index, useNativeDriver: true, speed: 18, bounciness: 7 }).start();
  }, [index, x, reduced]);

  const segW = width > 0 ? (width - 8) / options.length : 0;
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={[styles.segmented, style]} onLayout={onLayout} accessibilityRole="tablist">
      {segW > 0 && (
        <Animated.View
          style={[
            styles.segIndicator,
            { width: segW, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, segW] }) }] },
          ]}
        />
      )}
      {options.map((o) => (
        <Pressable
          key={o.key}
          accessibilityRole="tab"
          accessibilityLabel={o.label}
          accessibilityState={{ selected: o.key === value }}
          style={styles.segItem}
          onPress={() => {
            if (o.key !== value) haptic.tap();
            onChange(o.key);
          }}
        >
          <Text numberOfLines={1} style={[styles.segText, o.key === value && { color: colors.text }]}>
            {o.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---------- Progress bar ----------

export function ProgressBar({
  value,
  color = colors.green,
  height = 8,
  track = 'rgba(255,255,255,0.06)',
}: {
  value: number;
  color?: string;
  height?: number;
  track?: string;
}) {
  const anim = useState(() => new Animated.Value(0))[0];
  const clamped = Math.max(0, Math.min(1, value || 0));
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) anim.setValue(clamped);
    else Animated.spring(anim, { toValue: clamped, useNativeDriver: false, speed: 10, bounciness: 2 }).start();
  }, [clamped, anim, reduced]);
  return (
    <View
      style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
    >
      <Animated.View
        style={{
          height,
          borderRadius: height,
          backgroundColor: color,
          width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

// ---------- Section header ----------

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={type.h2}>{title}</Text>
      {action ? (
        <Pressable hitSlop={12} onPress={onAction} style={styles.sectionAction} accessibilityRole="button" accessibilityLabel={action}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <ChevronRight size={14} color={colors.textDim} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );
}

// ---------- Field label ----------

export function FieldLabel({ children }: { children: string }) {
  return <Text style={styles.fieldLabel}>{children.toUpperCase()}</Text>;
}

// ---------- Primary button ----------

export function PrimaryButton({
  label,
  onPress,
  disabled,
  tone = 'light',
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'light' | 'green' | 'danger' | 'ghost';
  style?: StyleProp<ViewStyle>;
}) {
  const bg =
    tone === 'green' ? colors.green : tone === 'danger' ? colors.redSoft : tone === 'ghost' ? colors.card2 : colors.text;
  const fg = tone === 'light' ? colors.bg : tone === 'danger' ? colors.red : tone === 'ghost' ? colors.text : '#04130D';
  return (
    <ScalePress
      onPress={disabled ? undefined : onPress}
      haptics={!disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : 1 }, style]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </ScalePress>
  );
}

// ---------- Pill toggle (switch) ----------

export function Toggle({
  value,
  onChange,
  tint = colors.green,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  tint?: string;
  /** Spoken by screen readers, e.g. "Gasto hormiga". */
  label?: string;
}) {
  const anim = useState(() => new Animated.Value(value ? 1 : 0))[0];
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) anim.setValue(value ? 1 : 0);
    else Animated.spring(anim, { toValue: value ? 1 : 0, useNativeDriver: false, speed: 22, bounciness: 8 }).start();
  }, [value, anim, reduced]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      hitSlop={8}
      onPress={() => {
        haptic.soft();
        onChange(!value);
      }}
    >
      <Animated.View
        style={[
          styles.toggle,
          { backgroundColor: anim.interpolate({ inputRange: [0, 1], outputRange: ['#3A3A40', tint] }) },
        ]}
      >
        <Animated.View
          style={[styles.toggleKnob, { transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [2, 22] }) }] }]}
        />
      </Animated.View>
    </Pressable>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong, marginVertical: spacing.md }} />;
}

const styles = StyleSheet.create({
  surface: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    overflow: 'hidden',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.card2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.md + 2,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: radius.md - 2,
    backgroundColor: colors.dockActive,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  segItem: { flex: 1, paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  segText: { color: colors.textMute, fontSize: 14, fontWeight: '600' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionActionText: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  fieldLabel: { ...type.tiny, marginBottom: spacing.sm, marginTop: spacing.lg },
  button: {
    height: 54,
    borderRadius: radius.squircle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },
  toggle: { width: 48, height: 28, borderRadius: 14, justifyContent: 'center' },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
});
