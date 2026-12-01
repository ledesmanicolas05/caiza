import React, { useState } from 'react';
import { ActivityIndicator, Alert, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Cloud, CloudOff, RefreshCw, Users } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { syncErrorMessage, SyncStatus, useSync } from '../sync/SyncProvider';
import { colors, radius, spacing, type } from '../theme';
import { haptic } from '../utils/haptics';
import { BottomSheet } from './BottomSheet';
import { Chip, FieldLabel, PrimaryButton, Surface } from './ui';

const STATUS_META: Record<SyncStatus, { label: string; color: string }> = {
  disabled: { label: '', color: colors.textMute },
  signedOut: { label: 'Solo en este teléfono', color: colors.textDim },
  noHousehold: { label: 'Falta crear o unirse a un hogar', color: colors.amber },
  syncing: { label: 'Sincronizando…', color: colors.blue },
  synced: { label: 'Sincronizado', color: colors.green },
  offline: { label: 'Sin conexión: se sube al volver', color: colors.amber },
};

type Step = 'email' | 'code' | 'join';

/** "Sincronización en pareja": connect with an email code, then create or join the household. */
export function SyncSection() {
  const sync = useSync();
  const { partner } = useFinance();
  const [sheet, setSheet] = useState<{ open: boolean; step: Step; session: number }>({ open: false, step: 'email', session: 0 });
  const open = (step: Step) => setSheet((s) => ({ open: true, step, session: s.session + 1 }));

  if (sync.status === 'disabled') return null;
  const meta = STATUS_META[sync.status];
  const inHousehold = !!sync.householdId;

  const create = () =>
    Alert.alert(
      'Crear nuestro hogar',
      'Se suben a la nube los datos que tenés en este teléfono. Después tu pareja se une con un código y los ve en el suyo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Crear',
          onPress: async () => {
            try {
              await sync.createHousehold();
              haptic.success();
            } catch (e) {
              Alert.alert('No se pudo crear', syncErrorMessage(e));
            }
          },
        },
      ],
    );

  return (
    <>
      <Surface style={{ marginTop: spacing.md }}>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: `${meta.color}22` }]}>
            {sync.status === 'offline' ? <CloudOff size={18} color={meta.color} /> : <Cloud size={18} color={meta.color} />}
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text style={type.body}>Sincronización en pareja</Text>
            <Text style={[type.small, { marginTop: 2, color: meta.color }]}>{meta.label}</Text>
          </View>
          {sync.status === 'syncing' && <ActivityIndicator color={colors.blue} />}
        </View>

        {sync.status === 'signedOut' && (
          <>
            <Text style={[type.small, styles.text]}>
              Conectá tu email para que los dos vean los mismos gastos, tarjetas y metas en sus celulares, en tiempo real.
            </Text>
            <PrimaryButton label="Conectar con mi email" tone="green" onPress={() => open('email')} style={styles.button} />
          </>
        )}

        {sync.status === 'noHousehold' && (
          <>
            <Text style={[type.small, styles.text]}>Conectado como {sync.email}. ¿Quién arranca?</Text>
            <PrimaryButton label="Crear nuestro hogar" tone="green" onPress={create} style={styles.button} />
            <PrimaryButton label="Unirme con un código" tone="ghost" onPress={() => open('join')} style={{ marginTop: spacing.sm }} />
          </>
        )}

        {inHousehold && (
          <>
            <Text style={[type.small, styles.text]}>
              {sync.email} · Vos sos {sync.mySlot ? `${partner(sync.mySlot).avatar} ${partner(sync.mySlot).name}` : '—'}
              {sync.lastSyncedAt ? ` · Último sync ${sync.lastSyncedAt.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}` : ''}
            </Text>
            {sync.memberCount < 2 && sync.inviteCode && (
              <View style={styles.invite}>
                <Users size={18} color={colors.text} />
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={type.small}>Código para tu pareja</Text>
                  <Text style={styles.code} selectable accessibilityLabel={`Código ${sync.inviteCode.split('').join(' ')}`}>
                    {sync.inviteCode}
                  </Text>
                </View>
                <Chip
                  compact
                  label="Compartir"
                  onPress={() =>
                    Share.share({
                      message: `Unite a nuestro hogar en Caiza con este código: ${sync.inviteCode}`,
                    })
                  }
                />
              </View>
            )}
            <View style={styles.actions}>
              <Chip
                compact
                label="Sincronizar ahora"
                icon={<RefreshCw size={13} color={colors.textMute} strokeWidth={2.4} />}
                onPress={() => sync.syncNow()}
              />
              <Chip
                compact
                label="Cerrar sesión"
                onPress={() =>
                  Alert.alert('Cerrar sesión', 'Tus datos quedan en este teléfono, pero deja de sincronizar con tu pareja.', [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                      text: 'Cerrar sesión',
                      style: 'destructive',
                      onPress: () => {
                        setSheet((s) => ({ ...s, open: false }));
                        sync.signOut();
                      },
                    },
                  ])
                }
              />
            </View>
          </>
        )}
      </Surface>

      <ConnectSheet
        key={`connect-${sheet.session}`}
        // Closes by itself once signed in (e.g. from the email link) or once in a household.
        visible={sheet.open && sync.status === (sheet.step === 'join' ? 'noHousehold' : 'signedOut')}
        initialStep={sheet.step}
        onClose={() => setSheet((s) => ({ ...s, open: false }))}
      />
    </>
  );
}

function ConnectSheet({ visible, initialStep, onClose }: { visible: boolean; initialStep: Step; onClose: () => void }) {
  const sync = useSync();
  const [step, setStep] = useState<Step>(initialStep);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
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

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());
  const title = step === 'email' ? 'Conectá tu email' : step === 'code' ? 'Revisá tu mail' : 'Unirme al hogar';

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.lg }}>
        {step === 'email' && (
          <>
            <Text style={type.small}>Te mandamos un mail para entrar. No hace falta contraseña.</Text>
            <FieldLabel>Email</FieldLabel>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="tu@email.com"
              placeholderTextColor={colors.textMute}
              style={styles.input}
              accessibilityLabel="Email"
            />
            <PrimaryButton
              label={busy ? 'Enviando…' : 'Enviarme el mail'}
              tone="green"
              disabled={!validEmail || busy}
              style={styles.button}
              onPress={() =>
                run(async () => {
                  await sync.sendCode(email);
                  setStep('code');
                })
              }
            />
          </>
        )}

        {step === 'code' && (
          <>
            <Text style={[type.small, { lineHeight: 19 }]}>
              Lo mandamos a {email.trim()} (revisá también spam). Abrilo desde este celular y tocá el link: la app se abre y
              quedás conectado. Si el mail trae un código de 6 dígitos, ingresalo acá.
            </Text>
            <FieldLabel>Código</FieldLabel>
            <TextInput
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              placeholder="123456"
              placeholderTextColor={colors.textMute}
              style={[styles.input, styles.codeInput]}
              accessibilityLabel="Código de 6 dígitos"
            />
            <PrimaryButton
              label={busy ? 'Verificando…' : 'Entrar'}
              tone="green"
              disabled={code.length !== 6 || busy}
              style={styles.button}
              onPress={() =>
                run(async () => {
                  await sync.verifyCode(email, code);
                  haptic.success();
                  onClose();
                })
              }
            />
            <PrimaryButton label="Cambiar email" tone="ghost" onPress={() => setStep('email')} style={{ marginTop: spacing.sm }} />
          </>
        )}

        {step === 'join' && (
          <>
            <Text style={type.small}>
              Pedile a tu pareja el código que aparece en su app. Tus datos de este teléfono se guardan como copia y pasás a ver los del hogar.
            </Text>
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
              style={styles.button}
              onPress={() =>
                run(async () => {
                  await sync.joinHousehold(code);
                  haptic.success();
                  onClose();
                })
              }
            />
          </>
        )}

        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  text: { marginTop: spacing.md, lineHeight: 19 },
  button: { marginTop: spacing.lg },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.card2,
  },
  code: { color: colors.text, fontSize: 24, fontWeight: '800', letterSpacing: 4, marginTop: 2 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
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
  codeInput: { fontSize: 24, letterSpacing: 8, textAlign: 'center', fontWeight: '700' },
  error: { color: colors.red, marginTop: spacing.md, fontSize: 13.5, fontWeight: '600' },
});
