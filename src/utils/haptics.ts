import * as Haptics from 'expo-haptics';

// Haptics are a nicety: never let a missing engine (web, simulator) break a tap.
export const haptic = {
  tap: () => {
    Haptics.selectionAsync().catch(() => {});
  },
  soft: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  medium: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  success: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  warning: () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
};
