import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Fingerprint, RotateCcw } from 'lucide-react-native';
import { BottomSheet } from '../components/BottomSheet';
import { PartnerAvatar } from '../components/CategoryIcon';
import { KaisaAvatar } from '../components/KaisaAvatar';
import { SyncSection } from '../components/SyncSection';
import { CardSheen, FieldLabel, PrimaryButton, ScalePress, SectionHeader, Segmented, Surface, Toggle } from '../components/ui';
import { useAppLock } from '../context/AppLock';
import { useFinance } from '../context/FinanceContext';
import { colors, DOCK_SPACE, radius, spacing, type } from '../theme';
import type { Income, IncomeType, PartnerId } from '../types';
import { PARTNER_AVATARS, PARTNER_COLORS } from '../utils/categories';
import { householdIncome, incomeAppliesTo, incomeRatio, monthKey, monthSummary, partnerIncome } from '../utils/finance';
import { formatAmountInput, formatMoney, formatPercent, MONTHS, parseAmount, uid } from '../utils/format';
import { haptic } from '../utils/haptics';

const INCOME_TYPE_LABEL: Record<IncomeType, string> = { sueldo: 'Sueldo', extra: 'Ingreso extra', bono: 'Bono' };

/** 'YYYY-MM' → 'noviembre 2026'. */
function monthName(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

function incomeFrequency(i: Income): string {
  return i.month ? `Solo ${monthName(i.month)}` : 'Todos los meses';
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { state, resetSample } = useFinance();
  const appLock = useAppLock();
  // `session` changes on every open so each sheet remounts with fresh form state.
  const [partnerForm, setPartnerForm] = useState<{ open: boolean; partnerId: PartnerId; session: number }>({ open: false, partnerId: 'p1', session: 0 });
  const [incomeForm, setIncomeForm] = useState<{ open: boolean; id?: string; partnerId: PartnerId; session: number }>({ open: false, partnerId: 'p1', session: 0 });
  const openIncome = (partnerId: PartnerId, id?: string) => setIncomeForm((f) => ({ open: true, id, partnerId, session: f.session + 1 }));

  const ratio = incomeRatio(state);
  const total = householdIncome(state);
  const s = useMemo(() => monthSummary(state, 'pareja'), [state]);

  const restore = () => {
    Alert.alert(
      'Restaurar datos de ejemplo',
      'Se reemplazan todos sus gastos, tarjetas, sueldos y metas por los datos de ejemplo. No se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: () => {
            resetSample();
            haptic.success();
          },
        },
      ],
    );
  };

  return (
    <>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.xl, paddingBottom: DOCK_SPACE + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[type.title, { marginBottom: spacing.lg }]}>La pareja</Text>

        <View style={styles.partners}>
          {state.partners.map((p) => (
            <ScalePress key={p.id} onPress={() => setPartnerForm((f) => ({ open: true, partnerId: p.id, session: f.session + 1 }))} style={styles.partnerCard}>
              <CardSheen accent={p.color} />
              <PartnerAvatar partner={p} size={56} ring />
              <Text style={[type.h2, { marginTop: spacing.md }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text style={type.small}>{formatMoney(partnerIncome(state, p.id))}/mes</Text>
              <Text style={[styles.pct, { color: p.color }]}>{formatPercent(ratio[p.id])} del hogar</Text>
            </ScalePress>
          ))}
        </View>

        <Surface style={{ marginTop: spacing.md }}>
          <Row label="Ingreso total del hogar" value={formatMoney(total)} strong />
          <Row label="Compromisos fijos y cuotas" value={formatMoney(s.fixed)} />
          <Row label="Reserva para anuales" value={formatMoney(s.annualReserve)} />
          <Row label="Gasto variable del mes" value={formatMoney(s.variable)} />
          <View style={styles.sep} />
          <Row label="Flujo libre" value={formatMoney(s.free)} strong tone={s.free >= 0 ? colors.green : colors.red} />
        </Surface>

        {state.partners.map((p) => {
          // Recurring incomes plus one-offs for this month or later; past one-offs only affect their month.
          const thisMonth = monthKey(new Date());
          const incomes = state.incomes.filter((i) => i.partnerId === p.id && (!i.month || i.month >= thisMonth));
          return (
            <View key={p.id}>
              <SectionHeader
                title={`Ingresos de ${p.name}`}
                action="+ Agregar"
                onAction={() => openIncome(p.id)}
              />
              <Surface style={{ paddingVertical: spacing.sm }}>
                {incomes.length === 0 && <Text style={[type.small, { paddingVertical: spacing.md }]}>Sin ingresos cargados.</Text>}
                {incomes.map((i, idx) => (
                  <ScalePress
                    key={i.id}
                    scaleTo={0.98}
                    onPress={() => openIncome(p.id, i.id)}
                    style={[styles.incomeRow, idx > 0 && styles.incomeBorder]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={type.body}>{i.label}</Text>
                      <Text style={[type.small, { marginTop: 2 }]}>
                        {INCOME_TYPE_LABEL[i.type]} · {incomeFrequency(i)}
                      </Text>
                    </View>
                    <Text style={[type.body, { fontWeight: '700', marginRight: spacing.sm }, !incomeAppliesTo(i) && { color: colors.textMute }]}>
                      {formatMoney(i.amount)}
                    </Text>
                    <ChevronRight size={18} color={colors.textMute} />
                  </ScalePress>
                ))}
              </Surface>
            </View>
          );
        })}

        <SectionHeader title="Ajustes" />
        <SyncSection />
        <View style={{ height: spacing.md }} />
        <View style={[styles.settingRow, { marginBottom: spacing.md }]}>
          <CardSheen />
          <View style={[styles.settingIcon, { backgroundColor: colors.greenSoft }]}>
            <Fingerprint size={18} color={colors.green} />
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={type.body}>Bloquear con huella o PIN</Text>
            <Text style={[type.small, { marginTop: 2 }]}>Al abrir la app y al volver después de 30 s</Text>
          </View>
          <Toggle
            label="Bloquear con huella o PIN"
            value={appLock.enabled}
            onChange={async (on) => {
              const final = await appLock.setEnabled(on);
              if (on && !final) {
                Alert.alert(
                  'No se pudo activar',
                  'Configurá una huella o un PIN de pantalla en el teléfono y confirmá cuando te lo pida.',
                );
              }
            }}
          />
        </View>
        <ScalePress onPress={restore} style={styles.settingRow}>
          <CardSheen />
          <View style={styles.settingIcon}>
            <RotateCcw size={18} color={colors.amber} />
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={type.body}>Restaurar datos de ejemplo</Text>
            <Text style={[type.small, { marginTop: 2 }]}>Vuelve al estado inicial de la app</Text>
          </View>
          <ChevronRight size={18} color={colors.textMute} />
        </ScalePress>

        <View style={styles.footer}>
          <KaisaAvatar mood="happy" size={110} />
          <Text style={[type.small, { marginTop: spacing.sm }]}>Caiza · finanzas en pareja</Text>
          <Text style={[type.tiny, { marginTop: 4 }]}>Los datos se guardan solo en este teléfono</Text>
        </View>
      </ScrollView>

      <PartnerSheet
        key={`partner-${partnerForm.session}`}
        visible={partnerForm.open}
        partnerId={partnerForm.partnerId}
        onClose={() => setPartnerForm((f) => ({ ...f, open: false }))}
      />
      <IncomeSheet
        key={`income-${incomeForm.session}`}
        visible={incomeForm.open}
        incomeId={incomeForm.id}
        partnerId={incomeForm.partnerId}
        onClose={() => setIncomeForm((f) => ({ ...f, open: false }))}
      />
    </>
  );
}

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <View style={styles.row}>
      <Text style={[type.small, strong && { color: colors.text }]}>{label}</Text>
      <Text style={[type.body, { fontWeight: strong ? '800' : '600' }, tone ? { color: tone } : null]}>{value}</Text>
    </View>
  );
}

function PartnerSheet({ visible, partnerId, onClose }: { visible: boolean; partnerId: PartnerId; onClose: () => void }) {
  const { partner, updatePartner } = useFinance();
  const p = partner(partnerId);
  // Remounted by the parent (via `key`) on every open.
  const [name, setName] = useState(p.name);
  const [avatar, setAvatar] = useState(p.avatar);
  const [color, setColor] = useState(p.color);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Editar perfil">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.lg }}>
        <FieldLabel>Nombre</FieldLabel>
        <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Nombre" placeholderTextColor={colors.textMute} maxLength={16} />
        <FieldLabel>Avatar</FieldLabel>
        <View style={styles.grid}>
          {PARTNER_AVATARS.map((a) => (
            <ScalePress key={a} onPress={() => setAvatar(a)} style={[styles.avatarBtn, avatar === a && { borderColor: color, backgroundColor: `${color}22` }]}>
              <Text style={{ fontSize: 24 }}>{a}</Text>
            </ScalePress>
          ))}
        </View>
        <FieldLabel>Color</FieldLabel>
        <View style={styles.grid}>
          {PARTNER_COLORS.map((c) => (
            <ScalePress key={c} onPress={() => setColor(c)} style={[styles.swatch, { backgroundColor: c }, color === c && { borderColor: '#fff' }]}>
              <Text />
            </ScalePress>
          ))}
        </View>
        <PrimaryButton
          label="Guardar"
          tone="green"
          disabled={!name.trim()}
          style={{ marginTop: spacing.xl }}
          onPress={() => {
            if (!name.trim()) return;
            updatePartner(partnerId, { name: name.trim(), avatar, color });
            haptic.success();
            onClose();
          }}
        />
      </ScrollView>
    </BottomSheet>
  );
}

function IncomeSheet({
  visible,
  incomeId,
  partnerId,
  onClose,
}: {
  visible: boolean;
  incomeId?: string;
  partnerId: PartnerId;
  onClose: () => void;
}) {
  const { state, saveIncome, deleteIncome, partner } = useFinance();
  const editing = state.incomes.find((i) => i.id === incomeId);
  // Remounted by the parent (via `key`) on every open.
  const [label, setLabel] = useState(editing?.label ?? '');
  const [amount, setAmount] = useState(() => (editing ? formatAmountInput(String(editing.amount)) : ''));
  const [kind, setKind] = useState<IncomeType>(editing?.type ?? 'sueldo');
  /** One-off income for a single month (bonus, aguinaldo…) vs. recurring. */
  const [oneOff, setOneOff] = useState(!!editing?.month);
  const month = editing?.month ?? monthKey(new Date());

  const value = parseAmount(amount);
  const owner = partner(editing?.partnerId ?? partnerId);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={editing ? 'Editar ingreso' : `Nuevo ingreso de ${owner.name}`}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.lg }}>
        <FieldLabel>Tipo</FieldLabel>
        <Segmented
          options={[
            { key: 'sueldo', label: 'Sueldo' },
            { key: 'extra', label: 'Extra' },
            { key: 'bono', label: 'Bono' },
          ]}
          value={kind}
          onChange={setKind}
        />
        <FieldLabel>Descripción</FieldLabel>
        <TextInput
          value={label}
          onChangeText={setLabel}
          placeholder={INCOME_TYPE_LABEL[kind]}
          placeholderTextColor={colors.textMute}
          style={styles.input}
        />
        <FieldLabel>¿Cada cuánto?</FieldLabel>
        <Segmented
          options={[
            { key: 'recurring', label: 'Todos los meses' },
            { key: 'once', label: `Solo ${MONTHS[Number(month.split('-')[1]) - 1]}` },
          ]}
          value={oneOff ? 'once' : 'recurring'}
          onChange={(k) => setOneOff(k === 'once')}
        />
        <FieldLabel>{oneOff ? 'Monto' : 'Monto mensual'}</FieldLabel>
        <TextInput
          value={amount}
          onChangeText={(t) => setAmount(formatAmountInput(t))}
          keyboardType="number-pad"
          placeholder="$ 0"
          placeholderTextColor={colors.textMute}
          style={styles.input}
        />
        <PrimaryButton
          label="Guardar ingreso"
          tone="green"
          disabled={value <= 0}
          style={{ marginTop: spacing.xl }}
          onPress={() => {
            if (value <= 0) return;
            const income: Income = {
              id: editing?.id ?? uid(),
              partnerId: editing?.partnerId ?? partnerId,
              label: label.trim() || INCOME_TYPE_LABEL[kind],
              amount: value,
              type: kind,
            };
            if (oneOff) income.month = month;
            saveIncome(income);
            haptic.success();
            onClose();
          }}
        />
        {editing && (
          <PrimaryButton
            label="Eliminar ingreso"
            tone="danger"
            style={{ marginTop: spacing.sm }}
            onPress={() => {
              deleteIncome(editing.id);
              onClose();
            }}
          />
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  partners: { flexDirection: 'row', gap: spacing.md },
  partnerCard: {
    overflow: 'hidden',
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  pct: { fontSize: 12, fontWeight: '700', marginTop: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 },
  sep: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  incomeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md },
  incomeBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  settingRow: {
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { alignItems: 'center', marginTop: spacing.xxl * 1.5 },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  avatarBtn: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatch: { width: 40, height: 40, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
});
