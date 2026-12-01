import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Bug } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { useMySlot } from '../sync/SyncProvider';
import { colors, radius, spacing, type } from '../theme';
import type { CategoryId, Expense, Horizon, PartnerId, PaymentMethod, SplitMode } from '../types';
import { CATEGORIES, getCategory, INSTALLMENT_OPTIONS, PAYMENT_LABELS, SPLIT_LABELS } from '../utils/categories';
import { cardUsage } from '../utils/finance';
import { formatAmountInput, formatDateLong, formatMoney, isSameDay, MONTHS, parseAmount, uid } from '../utils/format';
import { haptic } from '../utils/haptics';
import { BottomSheet } from './BottomSheet';
import { DatePicker } from './DatePicker';
import { useDeleteExpenseWithUndo } from './Toast';
import { Chip, FieldLabel, PrimaryButton, Segmented, Toggle } from './ui';

/** "noviembre 2026" for an ISO date. */
function monthLabel(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  editing?: Expense;
}


const HORIZONS: { key: Horizon; label: string }[] = [
  { key: 'diario', label: 'Diario' },
  { key: 'mensual', label: 'Mensual' },
  { key: 'anual', label: 'Anual' },
];

const HORMIGA_MAX = 15000;

export function QuickAddSheet({ visible, onClose, editing }: Props) {
  const { state, saveExpense } = useFinance();
  const deleteWithUndo = useDeleteExpenseWithUndo();
  const mySlot = useMySlot();
  // A partner's own view wins; in the joint view, the phone's owner (once synced) pays by default.
  const defaultPayer: PartnerId = state.viewMode === 'p1' || state.viewMode === 'p2' ? state.viewMode : (mySlot ?? 'p1');

  // The parent remounts this sheet (via `key`) on every open, so initial state comes straight from props.
  const [amountText, setAmountText] = useState(() => (editing ? formatAmountInput(String(Math.round(editing.amount))) : ''));
  const [description, setDescription] = useState(editing?.description ?? '');
  const [category, setCategory] = useState<CategoryId>(editing?.category ?? 'super');
  const [method, setMethod] = useState<PaymentMethod>(editing?.paymentMethod ?? 'debito');
  const [cardId, setCardId] = useState<string | undefined>(editing ? editing.cardId : state.cards[0]?.id);
  const [installments, setInstallments] = useState(editing?.installments ?? 1);
  const [horizon, setHorizon] = useState<Horizon>(editing?.horizon ?? 'diario');
  const [fixed, setFixed] = useState(editing?.fixed ?? false);
  /** Last month a fixed bill is charged; undefined while it's still active. */
  const [endDate, setEndDate] = useState<string | undefined>(editing?.endDate);
  /** null = follow Kaisa's suggestion; boolean = the user decided. */
  const [hormigaChoice, setHormigaChoice] = useState<boolean | null>(editing ? editing.isHormiga : null);
  const [paidBy, setPaidBy] = useState<PartnerId>(editing?.paidBy ?? defaultPayer);
  const [split, setSplit] = useState<SplitMode>(editing?.split ?? 'mitad');
  const [date, setDate] = useState(() => (editing ? new Date(editing.date) : new Date()));
  const [showPicker, setShowPicker] = useState(false);

  const amount = parseAmount(amountText);

  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  // Annual bills can be scheduled ahead (vencimientos); everything else happened already.
  const maxDate =
    horizon === 'anual'
      ? new Date(today.getFullYear() + 1, today.getMonth(), today.getDate(), 23, 59)
      : new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59);
  const pickRelative = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setDate(d);
    setShowPicker(false);
  };

  // Suggest "gasto hormiga" for small purchases in typical ant categories.
  const isHormiga = hormigaChoice ?? (getCategory(category).hormiga && (amount === 0 || amount <= HORMIGA_MAX));

  const selectedCard = state.cards.find((c) => c.id === cardId);
  const usage = useMemo(() => {
    if (!selectedCard) return undefined;
    const u = cardUsage(state, selectedCard);
    // When editing, don't count the purchase against itself.
    if (editing && editing.cardId === selectedCard.id) {
      const own = u.items.find((i) => i.expense.id === editing.id);
      if (own) return { ...u, available: u.available + own.status.remainingAmount, used: u.used - own.status.remainingAmount };
    }
    return u;
  }, [state, selectedCard, editing]);

  const isCredit = method === 'credito';
  const overLimit = isCredit && usage ? amount > usage.available : false;
  const canSave = amount > 0 && (!isCredit || !!selectedCard);

  const save = () => {
    if (!canSave) return;
    const expense: Expense = {
      id: editing?.id ?? uid(),
      amount,
      description: description.trim() || getCategory(category).label,
      category,
      date: date.toISOString(),
      horizon,
      paymentMethod: method,
      cardId: isCredit ? cardId : undefined,
      installments: isCredit ? installments : 1,
      paidBy,
      split,
      isHormiga,
      fixed: horizon === 'mensual' ? fixed : false,
    };
    if (expense.fixed && endDate) expense.endDate = endDate;
    saveExpense(expense);
    haptic.success();
    onClose();
  };

  const remove = () => {
    if (!editing) return;
    onClose();
    deleteWithUndo(editing);
  };

  const [p1, p2] = state.partners;

  return (
    <BottomSheet visible={visible} onClose={onClose} title={editing ? 'Editar gasto' : 'Nuevo gasto'} tall>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.xl }}
        showsVerticalScrollIndicator={false}
      >
        {/* Amount */}
        <View style={styles.amountBox}>
          <Text style={[styles.currency, amount > 0 && { color: colors.text }]}>$</Text>
          <TextInput
            value={amountText}
            onChangeText={(t) => setAmountText(formatAmountInput(t))}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={colors.textMute}
            style={styles.amountInput}
            autoFocus={!editing}
            maxLength={14}
            selectionColor={colors.green}
          />
        </View>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="¿En qué? (comercio o nota)"
          placeholderTextColor={colors.textMute}
          style={styles.input}
          returnKeyType="done"
          selectionColor={colors.green}
        />

        <FieldLabel>Categoría</FieldLabel>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow} keyboardShouldPersistTaps="handled">
          {CATEGORIES.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              selected={category === c.id}
              tint={c.color}
              icon={<c.Icon size={15} color={category === c.id ? c.color : colors.textMute} strokeWidth={2.3} />}
              onPress={() => setCategory(c.id)}
            />
          ))}
        </ScrollView>

        <FieldLabel>Medio de pago</FieldLabel>
        <Segmented
          options={(['credito', 'debito', 'efectivo'] as PaymentMethod[]).map((k) => ({ key: k, label: PAYMENT_LABELS[k] }))}
          value={method}
          onChange={(m) => {
            setMethod(m);
            if (m === 'credito' && !cardId) setCardId(state.cards[0]?.id);
          }}
        />

        {isCredit && (
          <View style={styles.creditBox}>
            {state.cards.length === 0 ? (
              <Text style={type.small}>Todavía no cargaron tarjetas. Agregalas desde la pestaña Tarjetas.</Text>
            ) : (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                  {state.cards.map((c) => (
                    <Chip key={c.id} label={c.name} selected={cardId === c.id} onPress={() => setCardId(c.id)} compact />
                  ))}
                </ScrollView>
                <Text style={[type.tiny, { marginTop: spacing.md, marginBottom: spacing.sm }]}>CUOTAS</Text>
                <View style={styles.wrapRow}>
                  {INSTALLMENT_OPTIONS.map((n) => (
                    <Chip
                      key={n}
                      label={n === 1 ? '1 pago' : `${n} cuotas`}
                      selected={installments === n}
                      onPress={() => setInstallments(n)}
                      compact
                    />
                  ))}
                </View>
                {amount > 0 && installments > 1 && (
                  <Text style={[type.small, { marginTop: spacing.sm }]}>
                    {installments} cuotas de {formatMoney(amount / installments)} · compromete {formatMoney(amount)} del límite
                  </Text>
                )}
                {usage && (
                  <Text style={[type.small, { marginTop: 6, color: overLimit ? colors.red : colors.textMute }]}>
                    {overLimit
                      ? `⚠️ Supera el disponible de ${formatMoney(usage.available)}`
                      : `Disponible después: ${formatMoney(usage.available - amount)} de ${formatMoney(usage.card.limit)}`}
                  </Text>
                )}
              </>
            )}
          </View>
        )}

        <View style={styles.hormigaRow}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Bug size={16} color={colors.amber} strokeWidth={2.4} />
              <Text style={type.body}>¿Es gasto hormiga?</Text>
            </View>
            <Text style={[type.small, { marginTop: 2 }]}>Cafés, kiosco, envíos, propinas…</Text>
          </View>
          <Toggle
            label="Gasto hormiga"
            value={isHormiga}
            onChange={setHormigaChoice}
          />
        </View>

        <FieldLabel>Horizonte</FieldLabel>
        <Segmented options={HORIZONS} value={horizon} onChange={setHorizon} />
        {horizon === 'mensual' && (
          <View style={[styles.hormigaRow, { marginTop: spacing.md }]}>
            <View style={{ flex: 1 }}>
              <Text style={type.body}>Gasto fijo</Text>
              <Text style={[type.small, { marginTop: 2 }]}>Se repite todos los meses (alquiler, prepaga…)</Text>
            </View>
            <Toggle value={fixed} onChange={setFixed} label="Gasto fijo" />
          </View>
        )}
        {horizon === 'mensual' && fixed && editing?.fixed && (
          <View style={[styles.hormigaRow, { marginTop: spacing.sm }]}>
            <View style={{ flex: 1 }}>
              <Text style={type.body}>{endDate ? 'Dado de baja' : 'Activo'}</Text>
              <Text style={[type.small, { marginTop: 2 }]}>
                {endDate ? `Último mes cobrado: ${monthLabel(endDate)}` : 'Se sigue cobrando todos los meses'}
              </Text>
            </View>
            <Chip
              compact
              label={endDate ? 'Reactivar' : 'Dar de baja'}
              tint={endDate ? colors.green : colors.red}
              selected
              onPress={() => {
                if (endDate) {
                  setEndDate(undefined);
                  return;
                }
                Alert.alert(
                  'Dar de baja',
                  `"${editing.description}" deja de contar desde el mes que viene. ${monthLabel(new Date().toISOString())} queda como último mes y el historial se conserva.`,
                  [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Dar de baja', style: 'destructive', onPress: () => setEndDate(new Date().toISOString()) },
                  ],
                );
              }}
            />
          </View>
        )}
        {horizon === 'anual' && amount > 0 && (
          <Text style={[type.small, { marginTop: spacing.sm }]}>Equivale a reservar {formatMoney(amount / 12)} por mes.</Text>
        )}

        <FieldLabel>¿Quién pagó?</FieldLabel>
        <Segmented
          options={[
            { key: 'p1', label: `${p1.avatar} ${p1.name}` },
            { key: 'p2', label: `${p2.avatar} ${p2.name}` },
          ]}
          value={paidBy}
          onChange={(k) => setPaidBy(k as PartnerId)}
        />

        <FieldLabel>¿Cómo se divide?</FieldLabel>
        <Segmented
          options={(['mitad', 'proporcional', 'individual'] as SplitMode[]).map((k) => ({ key: k, label: SPLIT_LABELS[k] }))}
          value={split}
          onChange={setSplit}
        />

        <FieldLabel>Fecha</FieldLabel>
        <View style={styles.wrapRow}>
          <Chip compact label="Hoy" selected={!showPicker && isSameDay(date, today)} onPress={() => pickRelative(0)} />
          <Chip compact label="Ayer" selected={!showPicker && isSameDay(date, yesterday)} onPress={() => pickRelative(-1)} />
          <Chip
            compact
            label="Otra fecha"
            selected={showPicker || (!isSameDay(date, today) && !isSameDay(date, yesterday))}
            onPress={() => setShowPicker((v) => !v)}
          />
        </View>
        <Text style={[type.small, { marginTop: spacing.sm, textTransform: 'capitalize' }]}>{formatDateLong(date.toISOString())}</Text>
        {showPicker && (
          <DatePicker
            value={date}
            maxDate={maxDate}
            onChange={(d) => {
              setDate(d);
              setShowPicker(false);
            }}
          />
        )}

        <PrimaryButton
          label={editing ? 'Guardar cambios' : amount > 0 ? `Guardar ${formatMoney(amount)}` : 'Guardar'}
          onPress={save}
          disabled={!canSave}
          tone="green"
          style={{ marginTop: spacing.xxl }}
        />
        {editing && <PrimaryButton label="Eliminar gasto" onPress={remove} tone="danger" style={{ marginTop: spacing.sm }} />}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  amountBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md },
  currency: { fontSize: 34, fontWeight: '600', color: colors.textMute, marginRight: 4 },
  amountInput: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -1.5,
    minWidth: 60,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    padding: 0,
  },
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
  hRow: { gap: spacing.sm, paddingRight: spacing.lg },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  creditBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hormigaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.card2,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
