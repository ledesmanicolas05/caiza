import { TabTrigger } from 'expo-router/ui';
import React, { useEffect, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { CreditCard, Plus, Search } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { colors, radius } from '../theme';
import { haptic } from '../utils/haptics';
import { ScalePress } from './ui';

const SIZE = 60;

/** Solid house with a little smile cut out of it. */
function SmileHomeIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M3.6 10.2 11 4.1a1.6 1.6 0 0 1 2 0l7.4 6.1c.4.3.6.8.6 1.3v7.2a2.3 2.3 0 0 1-2.3 2.3H5.3A2.3 2.3 0 0 1 3 18.7v-7.2c0-.5.2-1 .6-1.3Z"
        fill="#FFFFFF"
      />
      <Path d="M9.2 15.4c1.6 1.3 4 1.3 5.6 0" stroke={colors.dock} strokeWidth={1.9} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function CoupleAvatar() {
  const { state } = useFinance();
  const [a, b] = state.partners;
  return (
    <View style={styles.avatarWrap}>
      <View style={[styles.avatarCircle, { backgroundColor: `${a.color}55`, left: 0, zIndex: 2 }]}>
        <Text style={styles.avatarEmoji}>{a.avatar}</Text>
      </View>
      <View style={[styles.avatarCircle, { backgroundColor: `${b.color}55`, right: 0 }]}>
        <Text style={styles.avatarEmoji}>{b.avatar}</Text>
      </View>
    </View>
  );
}

/**
 * One squircle of the dock. Inside a TabTrigger (asChild) it receives `isFocused` and
 * `onPress` from Expo Router; the + button passes them itself.
 */
function DockButton({
  isFocused: active,
  onPress,
  children,
  primary,
  label,
}: {
  isFocused?: boolean;
  onPress?: (e: GestureResponderEvent) => void;
  children: React.ReactNode;
  primary?: boolean;
  label: string;
}) {
  const dot = useState(() => new Animated.Value(active ? 1 : 0))[0];
  useEffect(() => {
    Animated.spring(dot, { toValue: active ? 1 : 0, useNativeDriver: true, speed: 20, bounciness: 10 }).start();
  }, [active, dot]);

  return (
    <View style={styles.slot}>
      <ScalePress
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: !!active }}
        onPress={(e) => {
          if (primary) haptic.medium();
          else if (!active) haptic.tap();
          onPress?.(e);
        }}
        haptics={false}
        scaleTo={0.9}
        style={[styles.button, active && styles.buttonActive, primary && styles.buttonPrimary]}
      >
        {children}
      </ScalePress>
      <Animated.View style={[styles.dot, { opacity: dot, transform: [{ scale: dot }] }]} />
    </View>
  );
}

/** Floating dock of squircles. Must render inside expo-router/ui `<Tabs>` (tab names from TabKey). */
export function FloatingDock({ onAdd }: { onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.container, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {/* Fade so scrolling content dissolves behind the dock instead of clashing with it */}
      <Svg pointerEvents="none" style={[styles.fade, { height: 120 + insets.bottom }]}>
        <Defs>
          <LinearGradient id="dockFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.bg} stopOpacity={0} />
            <Stop offset="0.45" stopColor={colors.bg} stopOpacity={0.85} />
            <Stop offset="1" stopColor={colors.bg} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dockFade)" />
      </Svg>
      <View style={styles.row} pointerEvents="box-none">
        <TabTrigger name="inicio" asChild>
          <DockButton label="Inicio">
            <SmileHomeIcon />
          </DockButton>
        </TabTrigger>
        <TabTrigger name="movimientos" asChild>
          <DockButton label="Movimientos">
            <Search size={27} color="#FFFFFF" strokeWidth={2.6} />
          </DockButton>
        </TabTrigger>
        <DockButton label="Registrar gasto" primary onPress={onAdd}>
          <Plus size={28} color={colors.bg} strokeWidth={2.8} />
        </DockButton>
        <TabTrigger name="tarjetas" asChild>
          <DockButton label="Tarjetas">
            <CreditCard size={27} color="#FFFFFF" strokeWidth={2.3} />
          </DockButton>
        </TabTrigger>
        <TabTrigger name="pareja" asChild>
          <DockButton label="Pareja">
            <CoupleAvatar />
          </DockButton>
        </TabTrigger>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', gap: 10 },
  slot: { alignItems: 'center' },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.squircle,
    backgroundColor: colors.dock,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  buttonActive: { backgroundColor: colors.dockActive, borderColor: 'rgba(255,255,255,0.12)' },
  buttonPrimary: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.green, marginTop: 6 },
  avatarWrap: { width: 42, height: 30 },
  avatarCircle: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.dock,
  },
  avatarEmoji: { fontSize: 15 },
});
