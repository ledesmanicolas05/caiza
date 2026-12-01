import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KaisaAvatar } from '../components/KaisaAvatar';
import { Chip, FieldLabel, PrimaryButton, Surface } from '../components/ui';
import { useFinance } from '../context/FinanceContext';
import { buildOnboardingState, CardAnswer, DebtAnswer, FixedAnswer, OnboardingAnswers } from '../onboarding/buildState';
import { syncErrorMessage, useSync } from '../sync/SyncProvider';
import { colors, radius, spacing, type } from '../theme';
import type { CardBrand, CategoryId, KaisaMood } from '../types';
import { PARTNER_AVATARS } from '../utils/categories';
import { formatAmountInput, formatMoney, parseAmount, uid } from '../utils/format';
import { haptic } from '../utils/haptics';

/**
 * First run: create an account (email + password), then either set up the household with a
 * few questions or join the partner's with a code. Shown instead of the tabs until done.
 */
export function OnboardingScreen() {
  const sync = useSync();
  const profilePending = !!sync.householdId;
  return (
    <Frame>
      {sync.status === 'signedOut' ? <AuthFlow /> : profilePending ? <JoinProfile /> : <SetupFlow />}
    </Frame>
  );
}

// ---------- Layout ----------

function Frame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xxl, paddingHorizontal: spacing.xl }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Header({ mood = 'happy', title, subtitle, step }: { mood?: KaisaMood; title: string; subtitle?: string; step?: [number, number] }) {
  return (
    <View style={styles.header}>
      {step && (
        <View style={styles.dots} accessibilityLabel={`Paso ${step[0]} de ${step[1]}`}>
          {Array.from({ length: step[1] }, (_, i) => (
            <View key={i} style={[styles.dot, i < step[0] && { backgroundColor: colors.green, width: 18 }]} />
          ))}
        </View>
      )}
      <KaisaAvatar mood={mood} size={84} />
      <Text style={[type.title, styles.center, { marginTop: spacing.md }]}>{title}</Text>
      {subtitle && <Text style={[type.small, styles.center, styles.subtitle]}>{subtitle}</Text>}
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  money,
  ...rest
}: { label: string; value: string; onChangeText: (t: string) => void; money?: boolean } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ flex: 1 }}>
      <FieldLabel>{label}</FieldLabel>
      <View style={styles.inputWrap}>
        {money && <Text style={styles.prefix}>$</Text>}
        <TextInput
          value={value}
          onChangeText={money ? (t) => onChangeText(formatAmountInput(t)) : onChangeText}
          keyboardType={money ? 'number-pad' : rest.keyboardType}
          placeholderTextColor={colors.textMute}
          style={styles.input}
          accessibilityLabel={label}
          {...rest}
        />
      </View>
    </View>
  );
}

const dayInput = (t: string) => t.replace(/\D/g, '').slice(0, 2);
const validDay = (t: string) => {
  const n = Number(t);
  return Number.isInteger(n) && n >= 1 && n <= 31;
};

function ErrorText({ error }: { error: string | null }) {
  return error ? <Text style={styles.error}>{error}</Text> : null;
}

function useRunner() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(syncErrorMessage(e));
      haptic.warning();
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

// ---------- 1. Account ----------

function AuthFlow() {
  const sync = useSync();
  const [mode, setMode] = useState<'welcome' | 'signup' | 'signin'>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useRunner();

  if (mode === 'welcome') {
    return (
      <>
        <Header
          title="Hola, soy Kaisa"
          subtitle="Te ayudo a llevar las cuentas de la pareja: gastos, tarjetas, cuotas y metas, sincronizado en los dos celulares."
        />
        <PrimaryButton label="Crear cuenta" tone="green" onPress={() => setMode('signup')} style={styles.mtXl} />
        <PrimaryButton label="Ya tengo cuenta" tone="ghost" onPress={() => setMode('signin')} style={styles.mtSm} />
      </>
    );
  }

  const signup = mode === 'signup';
  const valid = /^\S+@\S+\.\S+$/.test(email.trim()) && password.length >= 6;
  return (
    <>
      <Header
        mood="thoughtful"
        title={signup ? 'Creá tu cuenta' : 'Entrá a tu cuenta'}
        subtitle={signup ? 'Cada uno usa su propio mail. Después se unen al mismo hogar.' : 'Con el mail y la contraseña que usaste al registrarte.'}
      />
      <Surface>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="tu@email.com"
        />
        <View style={styles.mtMd}>
          <Field
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={signup ? 'new-password' : 'current-password'}
            placeholder="Al menos 6 caracteres"
          />
        </View>
        <PrimaryButton
          label={busy ? 'Un segundo…' : signup ? 'Crear cuenta' : 'Entrar'}
          tone="green"
          disabled={!valid || busy}
          style={styles.mtLg}
          onPress={() => run(() => (signup ? sync.signUp(email, password) : sync.signIn(email, password)))}
        />
        <ErrorText error={error} />
      </Surface>
      <PrimaryButton
        label={signup ? 'Ya tengo cuenta' : 'No tengo cuenta'}
        tone="ghost"
        onPress={() => setMode(signup ? 'signin' : 'signup')}
        style={styles.mtMd}
      />
    </>
  );
}

// ---------- 2a. Create the household ----------

type SetupStep = 'choose' | 'join' | 'me' | 'partner' | 'cards' | 'debts' | 'fixed';
const QUESTION_STEPS: SetupStep[] = ['me', 'partner', 'cards', 'debts', 'fixed'];

function SetupFlow() {
  const sync = useSync();
  const [step, setStep] = useState<SetupStep>('choose');
  const [answers, setAnswers] = useState<OnboardingAnswers>({
    me: { name: '', avatar: PARTNER_AVATARS[0], salary: 0 },
    partner: { name: '', avatar: PARTNER_AVATARS[1], salary: 0 },
    cards: [],
    debts: [],
    fixed: [],
  });
  const { busy, error, run } = useRunner();
  const index = QUESTION_STEPS.indexOf(step);
  const progress: [number, number] | undefined = index >= 0 ? [index + 1, QUESTION_STEPS.length] : undefined;
  const next = () => setStep(QUESTION_STEPS[index + 1]);
  const back = () => setStep(index > 0 ? QUESTION_STEPS[index - 1] : 'choose');
  const patch = (p: Partial<OnboardingAnswers>) => setAnswers((a) => ({ ...a, ...p }));
  const finish = () =>
    run(async () => {
      await sync.createHousehold(buildOnboardingState(answers));
      haptic.success();
    });

  switch (step) {
    case 'choose':
      return (
        <>
          <Header title="¡Listo! ¿Quién arranca?" subtitle={`Conectado como ${sync.email}.`} />
          <ChoiceCard
            title="Armar nuestro hogar"
            detail="Te hago unas preguntas rápidas (sueldo, tarjetas, deudas) y después le pasás un código a tu pareja."
            onPress={() => setStep('me')}
            primary
          />
          <ChoiceCard
            title="Unirme con un código"
            detail="Tu pareja ya armó el hogar y te pasó un código de 6 caracteres."
            onPress={() => setStep('join')}
          />
          <PrimaryButton label="Cerrar sesión" tone="ghost" onPress={() => sync.signOut()} style={styles.mtLg} />
        </>
      );
    case 'join':
      return <JoinCode onBack={() => setStep('choose')} />;
    case 'me':
      return (
        <>
          <Header title="Empecemos por vos" subtitle="Con tu sueldo calculo cuánto aporta cada uno a los gastos compartidos." step={progress} />
          <PersonForm value={answers.me} onChange={(me) => patch({ me })} nameLabel="Tu nombre" salaryLabel="Tu sueldo mensual (en mano)" />
          <Nav onBack={back} onNext={next} nextDisabled={!answers.me.name.trim()} />
        </>
      );
    case 'partner':
      return (
        <>
          <Header title="¿Y tu pareja?" subtitle="Su sueldo es opcional: lo puede cargar cuando se una." step={progress} />
          <PersonForm
            value={answers.partner}
            onChange={(partner) => patch({ partner })}
            nameLabel="Su nombre"
            salaryLabel="Su sueldo mensual (opcional)"
          />
          <Nav onBack={back} onNext={next} />
        </>
      );
    case 'cards':
      return (
        <>
          <Header title="Tarjetas de crédito" subtitle="Con el límite y las fechas te aviso cuánto te queda y cuándo vence." step={progress} />
          <CardsStep cards={answers.cards} onChange={(cards) => patch({ cards })} />
          <Nav onBack={back} onNext={next} nextLabel={answers.cards.length ? 'Siguiente' : 'No tengo / después'} />
        </>
      );
    case 'debts':
      return (
        <>
          <Header mood="thoughtful" title="Deudas y cuotas" subtitle="Compras en cuotas que todavía estás pagando, o préstamos." step={progress} />
          <DebtsStep debts={answers.debts} cards={answers.cards} onChange={(debts) => patch({ debts })} />
          <Nav onBack={back} onNext={next} nextLabel={answers.debts.length ? 'Siguiente' : 'No tengo / después'} />
        </>
      );
    case 'fixed':
      return (
        <>
          <Header title="Gastos fijos" subtitle="Lo que pagan todos los meses. Se reparte según los sueldos; después lo podés cambiar." step={progress} />
          <FixedStep fixed={answers.fixed} onChange={(fixed) => patch({ fixed })} />
          <Nav onBack={back} onNext={finish} nextLabel={busy ? 'Armando todo…' : 'Terminar'} nextDisabled={busy} />
          <ErrorText error={error} />
        </>
      );
  }
}

function ChoiceCard({ title, detail, onPress, primary }: { title: string; detail: string; onPress: () => void; primary?: boolean }) {
  return (
    <Surface style={styles.mtMd} accent={primary ? colors.green : undefined}>
      <Text style={type.h2}>{title}</Text>
      <Text style={[type.small, { marginTop: 4, lineHeight: 19 }]}>{detail}</Text>
      <PrimaryButton label={primary ? 'Empezar' : 'Tengo un código'} tone={primary ? 'green' : 'ghost'} onPress={onPress} style={styles.mtMd} />
    </Surface>
  );
}

function Nav({ onBack, onNext, nextLabel = 'Siguiente', nextDisabled }: { onBack: () => void; onNext: () => void; nextLabel?: string; nextDisabled?: boolean }) {
  return (
    <View style={[styles.row, styles.mtXl]}>
      <PrimaryButton label="Atrás" tone="ghost" onPress={onBack} style={{ flex: 1 }} />
      <PrimaryButton label={nextLabel} tone="green" onPress={onNext} disabled={nextDisabled} style={{ flex: 2 }} />
    </View>
  );
}

function PersonForm({
  value,
  onChange,
  nameLabel,
  salaryLabel,
}: {
  value: { name: string; avatar: string; salary: number };
  onChange: (v: { name: string; avatar: string; salary: number }) => void;
  nameLabel: string;
  salaryLabel: string;
}) {
  const [salary, setSalary] = useState(value.salary ? formatAmountInput(String(value.salary)) : '');
  return (
    <Surface>
      <Field label={nameLabel} value={value.name} onChangeText={(name) => onChange({ ...value, name })} placeholder="Nombre" autoCapitalize="words" maxLength={20} />
      <FieldLabel>Avatar</FieldLabel>
      <View style={styles.wrap}>
        {PARTNER_AVATARS.map((a) => (
          <Chip key={a} label={a} compact selected={value.avatar === a} onPress={() => onChange({ ...value, avatar: a })} />
        ))}
      </View>
      <View style={styles.mtMd}>
        <Field
          label={salaryLabel}
          value={salary}
          money
          onChangeText={(t) => {
            setSalary(t);
            onChange({ ...value, salary: parseAmount(t) });
          }}
          placeholder="0"
        />
      </View>
    </Surface>
  );
}

// ---------- Lists (cards, debts, fixed) ----------

function ListItem({ title, detail, onRemove }: { title: string; detail: string; onRemove: () => void }) {
  return (
    <Surface style={[styles.row, styles.mtSm, { alignItems: 'center' }]} elevated>
      <View style={{ flex: 1 }}>
        <Text style={type.body}>{title}</Text>
        <Text style={[type.small, { marginTop: 2 }]}>{detail}</Text>
      </View>
      <Chip label="Quitar" compact onPress={onRemove} />
    </Surface>
  );
}

const BRANDS: { key: CardBrand; label: string }[] = [
  { key: 'visa', label: 'Visa' },
  { key: 'mastercard', label: 'Mastercard' },
  { key: 'amex', label: 'Amex' },
];

function CardsStep({ cards, onChange }: { cards: CardAnswer[]; onChange: (c: CardAnswer[]) => void }) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState<CardBrand>('visa');
  const [limit, setLimit] = useState('');
  const [closing, setClosing] = useState('');
  const [due, setDue] = useState('');
  const valid = !!name.trim() && parseAmount(limit) > 0 && validDay(closing) && validDay(due);
  const add = () => {
    onChange([...cards, { id: uid(), name: name.trim(), brand, limit: parseAmount(limit), closingDay: Number(closing), dueDay: Number(due) }]);
    setName('');
    setLimit('');
    setClosing('');
    setDue('');
    haptic.success();
  };
  return (
    <>
      {cards.map((c) => (
        <ListItem
          key={c.id}
          title={c.name}
          detail={`Límite ${formatMoney(c.limit)} · cierra el ${c.closingDay} · vence el ${c.dueDay}`}
          onRemove={() => onChange(cards.filter((x) => x.id !== c.id))}
        />
      ))}
      <Surface style={styles.mtMd}>
        <Field label="Nombre" value={name} onChangeText={setName} placeholder="Ej: Visa Galicia" maxLength={24} />
        <View style={styles.wrap}>
          {BRANDS.map((b) => (
            <Chip key={b.key} label={b.label} compact selected={brand === b.key} onPress={() => setBrand(b.key)} />
          ))}
        </View>
        <View style={styles.mtMd}>
          <Field label="Límite" value={limit} onChangeText={setLimit} money placeholder="0" />
        </View>
        <View style={[styles.row, styles.mtMd]}>
          <Field label="Día de cierre" value={closing} onChangeText={(t) => setClosing(dayInput(t))} keyboardType="number-pad" placeholder="24" />
          <Field label="Día de vencimiento" value={due} onChangeText={(t) => setDue(dayInput(t))} keyboardType="number-pad" placeholder="5" />
        </View>
        <PrimaryButton label="Agregar tarjeta" tone="ghost" disabled={!valid} onPress={add} style={styles.mtLg} />
      </Surface>
    </>
  );
}

function DebtsStep({ debts, cards, onChange }: { debts: DebtAnswer[]; cards: CardAnswer[]; onChange: (d: DebtAnswer[]) => void }) {
  const [description, setDescription] = useState('');
  const [monthly, setMonthly] = useState('');
  const [total, setTotal] = useState('');
  const [remaining, setRemaining] = useState('');
  const [cardId, setCardId] = useState<string | undefined>(cards[0]?.id);
  const t = Number(total);
  const r = Number(remaining);
  const valid = !!description.trim() && parseAmount(monthly) > 0 && t >= 1 && r >= 1 && r <= t;
  const add = () => {
    onChange([...debts, { id: uid(), description: description.trim(), monthly: parseAmount(monthly), total: t, remaining: r, cardId }]);
    setDescription('');
    setMonthly('');
    setTotal('');
    setRemaining('');
    haptic.success();
  };
  const cardName = (id?: string) => cards.find((c) => c.id === id)?.name ?? 'Préstamo / débito';
  return (
    <>
      {debts.map((d) => (
        <ListItem
          key={d.id}
          title={d.description}
          detail={`${formatMoney(d.monthly)} por mes · faltan ${d.remaining} de ${d.total} · ${cardName(d.cardId)}`}
          onRemove={() => onChange(debts.filter((x) => x.id !== d.id))}
        />
      ))}
      <Surface style={styles.mtMd}>
        <Field label="¿Qué es?" value={description} onChangeText={setDescription} placeholder="Ej: Heladera, préstamo personal" maxLength={32} />
        <View style={styles.mtMd}>
          <Field label="Cuota mensual" value={monthly} onChangeText={setMonthly} money placeholder="0" />
        </View>
        <View style={[styles.row, styles.mtMd]}>
          <Field label="Cuotas totales" value={total} onChangeText={(x) => setTotal(x.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" placeholder="12" />
          <Field label="Cuántas faltan" value={remaining} onChangeText={(x) => setRemaining(x.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" placeholder="4" />
        </View>
        {r > t && t > 0 && <Text style={styles.error}>No pueden faltar más cuotas que el total.</Text>}
        <FieldLabel>¿Cómo se paga?</FieldLabel>
        <View style={styles.wrap}>
          {cards.map((c) => (
            <Chip key={c.id} label={c.name} compact selected={cardId === c.id} onPress={() => setCardId(c.id)} />
          ))}
          <Chip label="Préstamo / débito" compact selected={!cardId} onPress={() => setCardId(undefined)} />
        </View>
        <PrimaryButton label="Agregar deuda" tone="ghost" disabled={!valid} onPress={add} style={styles.mtLg} />
      </Surface>
    </>
  );
}

const FIXED_PRESETS: { label: string; category: CategoryId }[] = [
  { label: 'Alquiler', category: 'hogar' },
  { label: 'Expensas', category: 'hogar' },
  { label: 'Luz y gas', category: 'servicios' },
  { label: 'Internet', category: 'servicios' },
  { label: 'Prepaga', category: 'salud' },
  { label: 'Streaming', category: 'suscripciones' },
];

function FixedStep({ fixed, onChange }: { fixed: FixedAnswer[]; onChange: (f: FixedAnswer[]) => void }) {
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CategoryId>('hogar');
  const [amount, setAmount] = useState('');
  const valid = !!description.trim() && parseAmount(amount) > 0;
  const add = () => {
    onChange([...fixed, { id: uid(), description: description.trim(), amount: parseAmount(amount), category }]);
    setDescription('');
    setAmount('');
    haptic.success();
  };
  return (
    <>
      {fixed.map((f) => (
        <ListItem key={f.id} title={f.description} detail={`${formatMoney(f.amount)} por mes`} onRemove={() => onChange(fixed.filter((x) => x.id !== f.id))} />
      ))}
      <Surface style={styles.mtMd}>
        <View style={styles.wrap}>
          {FIXED_PRESETS.map((p) => (
            <Chip
              key={p.label}
              label={p.label}
              compact
              selected={description === p.label}
              onPress={() => {
                setDescription(p.label);
                setCategory(p.category);
              }}
            />
          ))}
        </View>
        <View style={styles.mtMd}>
          <Field label="Descripción" value={description} onChangeText={setDescription} placeholder="Ej: Alquiler" maxLength={32} />
        </View>
        <View style={styles.mtMd}>
          <Field label="Monto mensual" value={amount} onChangeText={setAmount} money placeholder="0" />
        </View>
        <PrimaryButton label="Agregar gasto fijo" tone="ghost" disabled={!valid} onPress={add} style={styles.mtLg} />
      </Surface>
    </>
  );
}

// ---------- 2b. Join the partner's household ----------

function JoinCode({ onBack }: { onBack: () => void }) {
  const sync = useSync();
  const [code, setCode] = useState('');
  const { busy, error, run } = useRunner();
  return (
    <>
      <Header title="Unirme al hogar" subtitle="Pedile a tu pareja el código que le aparece en Pareja → Ajustes." />
      <Surface>
        <FieldLabel>Código del hogar</FieldLabel>
        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6))}
          autoCapitalize="characters"
          placeholder="A1B2C3"
          placeholderTextColor={colors.textMute}
          style={[styles.input, styles.codeInput]}
          accessibilityLabel="Código del hogar"
        />
        <PrimaryButton
          label={busy ? 'Uniéndome…' : 'Unirme'}
          tone="green"
          disabled={code.length !== 6 || busy}
          style={styles.mtLg}
          onPress={() => run(() => sync.joinHousehold(code))}
        />
        <ErrorText error={error} />
      </Surface>
      <PrimaryButton label="Atrás" tone="ghost" onPress={onBack} style={styles.mtMd} />
    </>
  );
}

function JoinProfile() {
  const sync = useSync();
  const { state, updatePartner, saveIncome } = useFinance();
  const slot = sync.mySlot ?? 'p2';
  const me = state.partners.find((p) => p.id === slot) ?? state.partners[1];
  const salaryId = `sueldo-${slot}`;
  const existing = state.incomes.find((i) => i.id === salaryId);
  const [profile, setProfile] = useState({ name: me.name, avatar: me.avatar, salary: existing?.amount ?? 0 });
  const { busy, run } = useRunner();
  const save = () =>
    run(async () => {
      updatePartner(slot, { name: profile.name.trim() || me.name, avatar: profile.avatar });
      if (profile.salary > 0) saveIncome({ id: salaryId, partnerId: slot, label: 'Sueldo', amount: profile.salary, type: 'sueldo' });
      await sync.finishProfile();
      haptic.success();
    });
  return (
    <>
      <Header title="¡Ya estás en el hogar!" subtitle="Revisá tus datos: así te ve tu pareja." />
      <PersonForm value={profile} onChange={setProfile} nameLabel="Tu nombre" salaryLabel="Tu sueldo mensual (en mano)" />
      <PrimaryButton label={busy ? 'Guardando…' : 'Entrar a Caiza'} tone="green" disabled={busy || !profile.name.trim()} onPress={save} style={styles.mtXl} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  center: { textAlign: 'center' },
  subtitle: { marginTop: spacing.sm, lineHeight: 19, maxWidth: 320 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.card2 },
  row: { flexDirection: 'row', gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  mtSm: { marginTop: spacing.sm },
  mtMd: { marginTop: spacing.md },
  mtLg: { marginTop: spacing.lg },
  mtXl: { marginTop: spacing.xl },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
  },
  prefix: { color: colors.textDim, fontSize: 15, marginRight: 4 },
  input: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: 13 },
  codeInput: {
    backgroundColor: colors.card2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: 'center',
    fontWeight: '700',
  },
  error: { color: colors.red, marginTop: spacing.md, fontSize: 13.5, fontWeight: '600' },
});
