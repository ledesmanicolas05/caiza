import React, { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { colors, radius, spacing, type } from '../theme';

const SCREEN_H = Dimensions.get('window').height;

interface Props {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Fill most of the screen (chat, long forms) instead of hugging content. */
  tall?: boolean;
  headerRight?: React.ReactNode;
}

/** Slide-up sheet with spring animation, backdrop fade and drag-down-to-dismiss on the handle. */
export function BottomSheet({ visible, onClose, title, subtitle, children, tall, headerRight }: Props) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const progress = useState(() => new Animated.Value(0))[0];
  const drag = useState(() => new Animated.Value(0))[0];
  // Mount as soon as we become visible; unmount only after the closing animation ends.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (visible) {
      drag.setValue(0);
      Animated.spring(progress, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 4 }).start();
    } else {
      Animated.timing(progress, { toValue: 0, duration: 200, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, drag, progress]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 120 || g.vy > 1.1) {
            onClose();
          } else {
            Animated.spring(drag, { toValue: 0, useNativeDriver: true, speed: 20, bounciness: 6 }).start();
          }
        },
      }),
    [drag, onClose],
  );

  if (!mounted) return null;

  const translateY = Animated.add(
    progress.interpolate({ inputRange: [0, 1], outputRange: [SCREEN_H, 0] }),
    drag,
  );

  return (
    <Modal transparent visible={mounted} animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay, opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.kav}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, spacing.lg), transform: [{ translateY }] },
              tall && { height: SCREEN_H * 0.9 },
              !tall && { maxHeight: SCREEN_H * 0.92 },
            ]}
          >
            <View {...pan.panHandlers} style={styles.header}>
              <View style={styles.handle} />
              {(title || headerRight) && (
                <View style={styles.titleRow}>
                  <View style={{ flex: 1 }}>
                    {title ? <Text style={type.title}>{title}</Text> : null}
                    {subtitle ? <Text style={[type.small, { marginTop: 2 }]}>{subtitle}</Text> : null}
                  </View>
                  {headerRight}
                  <Pressable hitSlop={12} onPress={onClose} style={styles.close}>
                    <X size={18} color={colors.textDim} strokeWidth={2.4} />
                  </Pressable>
                </View>
              )}
            </View>
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  kav: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  header: { paddingTop: 10, paddingHorizontal: spacing.xl },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginBottom: spacing.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  close: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
