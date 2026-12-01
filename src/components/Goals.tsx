import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { colors, radius, spacing, type } from '../theme';
import type { Goal, PartnerId, ViewMode } from '../types';
import { goalSaved } from '../utils/finance';
import { formatAmountInput, formatMoney, formatPercent, parseAmount, uid } from '../utils/format';
import { haptic } from '../utils/haptics';
import { BottomSheet } from './BottomSheet';
import { KaisaAvatar } from './KaisaAvatar';
import { CardSheen, Chip, FieldLabel, PrimaryButton, ProgressBar, ScalePress, Segmented, Toggle } from './ui';

export function GoalCard({
  goal,
  view,
  onContribute,
  onEdit,
}: {
  goal: Goal;
  view: ViewMode;
  onContribute: () => void;
  onEdit: () => void;
}) {
  const { partner } = useFinance();
  const saved = goalSaved(goal);
  const pct = goal.target > 0 ? saved / goal.target : 0;
  const p1 = goalSaved(goal, 'p1');
  const p2 = goalSaved(goal, 'p2');
  const done = pct >= 1;

  return (
    <ScalePress onPress={onEdit} scaleTo={0.98} style={styles.card}>
      <CardSheen accent={colors.green} />
      <View style={styles.row}>
        <Text style={styles.emoji}>{goal.emoji}</Text>
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <Text style={type.body} numberOfLines={1}>
            {goal.name}
          </Text>
          <Text style={[type.small, { marginTop: 2 }]}>
            {formatMoney(saved)} de {formatMoney(goal.target)}
          </Text>
        </View>
        <ScalePress onPress={onContribute} style={styles.addBtn} accessibilityLabel={`Aportar a ${goal.name}`}>
          <Plus size={18} color={colors.bg} strokeWidth={2.8} />
        </ScalePress>
      </View>
      <View style={{ marginTop: spacing.md }}>
        <ProgressBar value={pct} color={done ? colors.greenBright : colors.green} height={8} />
      </View>
      <View style={[styles.row, { marginTop: spacing.sm, justifyContent: 'space-between' }]}>
        <Text style={styles.meta}>
          {partner('p1').avatar} {formatMoney(p1)}
          {'   '}
          {partner('p2').avatar} {formatMoney(p2)}
        </Text>
        <Text style={[styles.meta, view !== 'pareja' && { color: colors.text }]}>
          {done ? '¡Meta cumplida! 🎉' : formatPercent(pct)}
        </Text>
      </View>
    </ScalePress>
  );
}

export function ContributionSheet({ visible, goalId, onClose }: { visible: boolean; goalId?: string; onClose: () => void }) {
  const { state, addContribution } = useFinance();
  const goal = state.goals.find((g) => g.id === goalId);
  // Remounted by the parent (via `key`) on every open.
  const [amount, setAmount] = useState('');
  const [who, setWho] = useState<PartnerId>(state.viewMode === 'p2' ? 'p2' : 'p1');

  const value = parseAmount(amount);
  const remaining = goal ? Math.max(0, goal.target - goalSaved(goal)) : 0;
  const [p1, p2] = state.partners;

  return (
    <BottomSheet visible={visible && !!goal} onClose={onClose} title={goal ? `Aportar a ${goal.name}` : ''} subtitle={`Faltan ${formatMoney(remaining)}`}>
      <View style={{ paddingHorizontal: spacing.xl }}>
        <View style={{ alignItems: 'center' }}>
          <KaisaAvatar mood="saving" size={96} />
        </View>
        <TextInput
          value={amount}
          onChangeText={(t) => setAmount(formatAmountInput(t))}
          keyboardType="number-pad"
          placeholder="$ 0"
          placeholderTextColor={colors.textMute}
          style={styles.bigInput}
          autoFocus
          selectionColor={colors.green}
        />
        <View style={styles.quick}>
          {[10000, 50000, 100000].map((v) => (
            <Chip key={v} compact label={`+${formatMoney(v)}`} onPress={() => setAmount(formatAmountInput(String(value + v)))} />
          ))}
          {remaining > 0 && <Chip compact label="Completar" onPress={() => setAmount(formatAmountInput(String(Math.round(remaining))))} />}
        </View>
        <FieldLabel>¿Quién aporta?</FieldLabel>
        <Segmented
          options={[
            { key: 'p1', label: `${p1.avatar} ${p1.name}` },
            { key: 'p2', label: `${p2.avatar} ${p2.name}` },
          ]}
          value={who}
          onChange={(k) => setWho(k as PartnerId)}
        />
        <PrimaryButton
          label={value > 0 ? `Aportar ${formatMoney(value)}` : 'Aportar'}
          tone="green"
          disabled={value <= 0}
          style={{ marginTop: spacing.xl }}
          onPress={() => {
            if (!goal || value <= 0) return;
            addContribution(goal.id, { id: uid(), partnerId: who, amount: value, date: new Date().toISOString() });
            haptic.success();
            onClose();
          }}
        />
      </View>
    </BottomSheet>
  );
}

const GOAL_EMOJIS = ['🏝️', '🛟', '🏠', '🚗', '💍', '✈️', '🎓', '🐾', '🎸', '💻'];

export function GoalFormSheet({ visible, goalId, onClose }: { visible: boolean; goalId?: string; onClose: () => void }) {
  const { state, saveGoal, deleteGoal } = useFinance();
  const editing = state.goals.find((g) => g.id === goalId);
  // Remounted by the parent (via `key`) on every open.
  const [name, setName] = useState(editing?.name ?? '');
  const [target, setTarget] = useState(() => (editing ? formatAmountInput(String(editing.target)) : ''));
  const [emoji, setEmoji] = useState(editing?.emoji ?? GOAL_EMOJIS[0]);
  const [emergency, setEmergency] = useState(!!editing?.isEmergencyFund);

  const canSave = name.trim().length > 0 && parseAmount(target) > 0;

  return (
    <BottomSheet visible={visible} onClose={onClose} title={editing ? 'Editar meta' : 'Nueva meta en pareja'}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.lg }}>
        <FieldLabel>Nombre</FieldLabel>
        <TextInput value={name} onChangeText={setName} placeholder="Ej: Vacaciones" placeholderTextColor={colors.textMute} style={styles.input} />
        <FieldLabel>Objetivo</FieldLabel>
        <TextInput
          value={target}
          onChangeText={(t) => setTarget(formatAmountInput(t))}
          keyboardType="number-pad"
          placeholder="$ 0"
          placeholderTextColor={colors.textMute}
          style={styles.input}
        />
        <FieldLabel>Ícono</FieldLabel>
        <View style={styles.quick}>
          {GOAL_EMOJIS.map((e) => (
            <ScalePress key={e} onPress={() => setEmoji(e)} style={[styles.emojiBtn, emoji === e && styles.emojiActive]}>
              <Text style={{ fontSize: 22 }}>{e}</Text>
            </ScalePress>
          ))}
        </View>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={type.body}>Es el fondo de emergencia</Text>
            <Text style={[type.small, { marginTop: 2 }]}>Kaisa lo usa para medir su colchón</Text>
          </View>
          <Toggle value={emergency} onChange={setEmergency} label="Es el fondo de emergencia" />
        </View>
        <PrimaryButton
          label="Guardar meta"
          tone="green"
          disabled={!canSave}
          style={{ marginTop: spacing.xl }}
          onPress={() => {
            if (!canSave) return;
            saveGoal({
              id: editing?.id ?? uid(),
              name: name.trim(),
              emoji,
              target: parseAmount(target),
              isEmergencyFund: emergency,
              contributions: editing?.contributions ?? [],
            });
            haptic.success();
            onClose();
          }}
        />
        {editing && (
          <PrimaryButton
            label="Eliminar meta"
            tone="danger"
            style={{ marginTop: spacing.sm }}
            onPress={() =>
              Alert.alert('Eliminar meta', `¿Eliminar "${editing.name}" y sus aportes?`, [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Eliminar',
                  style: 'destructive',
                  onPress: () => {
                    deleteGoal(editing.id);
                    onClose();
                  },
                },
              ])
            }
          />
        )}
      </ScrollView>
    </BottomSheet>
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
    marginBottom: spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  emoji: { fontSize: 28 },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { color: colors.textMute, fontSize: 12.5, fontWeight: '600' },
  bigInput: {
    fontSize: 40,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
    paddingVertical: spacing.md,
    letterSpacing: -1,
  },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  input: {
    backgroundColor: colors.card2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 15,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
  },
  emojiBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emojiActive: { borderColor: colors.green, backgroundColor: colors.greenSoft },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.card2,
  },
});
