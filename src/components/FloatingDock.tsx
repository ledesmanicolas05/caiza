import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { CreditCard, Plus, Search } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { colors, radius } from '../theme';
import type { TabKey } from '../types';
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

function DockButton({
  active,
  onPress,
  children,
  primary,
  label,
}: {
  active?: boolean;
  onPress: () => void;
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
        onPress={onPress}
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

export function FloatingDock({
  active,
  onChange,
  onAdd,
}: {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  onAdd: () => void;
}) {
  const insets = useSafeAreaInsets();
  const go = (tab: TabKey) => {
    haptic.tap();
    onChange(tab);
  };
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
        <DockButton label="Inicio" active={active === 'inicio'} onPress={() => go('inicio')}>
          <SmileHomeIcon />
        </DockButton>
        <DockButton label="Movimientos" active={active === 'buscar'} onPress={() => go('buscar')}>
          <Search size={27} color="#FFFFFF" strokeWidth={2.6} />
        </DockButton>
        <DockButton
          label="Registrar gasto"
          primary
          onPress={() => {
            haptic.medium();
            onAdd();
          }}
        >
          <Plus size={28} color={colors.bg} strokeWidth={2.8} />
        </DockButton>
        <DockButton label="Tarjetas" active={active === 'tarjetas'} onPress={() => go('tarjetas')}>
          <CreditCard size={27} color="#FFFFFF" strokeWidth={2.3} />
        </DockButton>
        <DockButton label="Pareja" active={active === 'pareja'} onPress={() => go('pareja')}>
          <CoupleAvatar />
        </DockButton>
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
