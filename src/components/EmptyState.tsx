import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type } from '../theme';
import type { KaisaMood } from '../types';
import { KaisaAvatar } from './KaisaAvatar';
import { PrimaryButton } from './ui';

/** Friendly empty state with Kaisa, a short explanation and an optional next step. */
export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  mood = 'neutral',
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  mood?: KaisaMood;
}) {
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`${title}. ${message}`}>
      <KaisaAvatar mood={mood} size={88} variant="full" />
      <Text style={[type.body, styles.title]}>{title}</Text>
      <Text style={[type.small, styles.message]}>{message}</Text>
      {actionLabel && onAction ? (
        <PrimaryButton label={actionLabel} onPress={onAction} tone="ghost" style={styles.button} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  title: { marginTop: spacing.sm, fontWeight: '700' },
  message: { marginTop: 4, textAlign: 'center', color: colors.textDim },
  button: { marginTop: spacing.lg, alignSelf: 'stretch' },
});
