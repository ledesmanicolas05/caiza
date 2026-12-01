import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFinance } from '../context/FinanceContext';
import { colors, radius, spacing } from '../theme';
import type { CardBrand, CreditCard, PartnerId } from '../types';
import { CARD_COLORS } from '../utils/categories';
import { formatAmountInput, parseAmount, uid } from '../utils/format';
import { haptic } from '../utils/haptics';
import { BottomSheet } from './BottomSheet';
import { FieldLabel, PrimaryButton, ScalePress, Segmented } from './ui';

export function CardFormSheet({ visible, cardId, onClose }: { visible: boolean; cardId?: string; onClose: () => void }) {
  const { state, saveCard, deleteCard } = useFinance();
  const editing = state.cards.find((c) => c.id === cardId);

  // Remounted by the parent (via `key`) on every open, so state starts from the card being edited.
  const [name, setName] = useState(editing?.name ?? '');
  const [brand, setBrand] = useState<CardBrand>(editing?.brand ?? 'visa');
  const [limit, setLimit] = useState(() => (editing ? formatAmountInput(String(editing.limit)) : ''));
  const [closing, setClosing] = useState(editing ? String(editing.closingDay) : '25');
  const [due, setDue] = useState(editing ? String(editing.dueDay) : '5');
  const [digits, setDigits] = useState(editing?.lastDigits ?? '');
  const [color, setColor] = useState(editing?.color ?? CARD_COLORS[state.cards.length % CARD_COLORS.length]);
  const [owner, setOwner] = useState<PartnerId>(editing?.ownerId ?? 'p1');

  const day = (t: string) => Math.min(31, Math.max(1, parseInt(t, 10) || 1));
  const limitValue = parseAmount(limit);
  const canSave = name.trim().length > 0 && limitValue > 0;

  const save = () => {
    if (!canSave) return;
    const card: CreditCard = {
      id: editing?.id ?? uid(),
      name: name.trim(),
      brand,
      limit: limitValue,
      closingDay: day(closing),
      dueDay: day(due),
      color,
      ownerId: owner,
      lastDigits: digits.replace(/\D/g, '').slice(-4),
    };
    saveCard(card);
    haptic.success();
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    Alert.alert('Eliminar tarjeta', `¿Eliminar ${editing.name}? Sus compras quedan en el historial como débito.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          deleteCard(editing.id);
          onClose();
        },
      },
    ]);
  };

  const [p1, p2] = state.partners;

  return (
    <BottomSheet visible={visible} onClose={onClose} title={editing ? 'Editar tarjeta' : 'Nueva tarjeta'} tall>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}>
        <FieldLabel>Nombre</FieldLabel>
        <TextInput value={name} onChangeText={setName} placeholder="Ej: Visa Galicia" placeholderTextColor={colors.textMute} style={styles.input} />

        <FieldLabel>Marca</FieldLabel>
        <Segmented
          options={[
            { key: 'visa', label: 'Visa' },
            { key: 'mastercard', label: 'Mastercard' },
            { key: 'amex', label: 'Amex' },
          ]}
          value={brand}
          onChange={setBrand}
        />

        <FieldLabel>Límite actual</FieldLabel>
        <TextInput
          value={limit}
          onChangeText={(t) => setLimit(formatAmountInput(t))}
          keyboardType="number-pad"
          placeholder="$ 0"
          placeholderTextColor={colors.textMute}
          style={styles.input}
        />

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <FieldLabel>Día de cierre</FieldLabel>
            <TextInput value={closing} onChangeText={(t) => setClosing(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" style={styles.input} />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel>Día de vencimiento</FieldLabel>
            <TextInput value={due} onChangeText={(t) => setDue(t.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" style={styles.input} />
          </View>
        </View>

        <FieldLabel>Últimos 4 dígitos (opcional)</FieldLabel>
        <TextInput
          value={digits}
          onChangeText={(t) => setDigits(t.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          placeholder="1234"
          placeholderTextColor={colors.textMute}
          style={styles.input}
        />

        <FieldLabel>Titular</FieldLabel>
        <Segmented
          options={[
            { key: 'p1', label: `${p1.avatar} ${p1.name}` },
            { key: 'p2', label: `${p2.avatar} ${p2.name}` },
          ]}
          value={owner}
          onChange={(k) => setOwner(k as PartnerId)}
        />

        <FieldLabel>Color</FieldLabel>
        <View style={styles.colors}>
          {CARD_COLORS.map((c) => (
            <ScalePress key={c} onPress={() => setColor(c)} style={[styles.swatch, { backgroundColor: c }, color === c && styles.swatchActive]}>
              <Text />
            </ScalePress>
          ))}
        </View>

        <PrimaryButton label="Guardar tarjeta" onPress={save} disabled={!canSave} tone="green" style={{ marginTop: spacing.xxl }} />
        {editing && <PrimaryButton label="Eliminar tarjeta" onPress={remove} tone="danger" style={{ marginTop: spacing.sm }} />}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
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
  row: { flexDirection: 'row', gap: spacing.md },
  colors: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
  swatch: { width: 40, height: 40, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  swatchActive: { borderColor: '#fff' },
});
