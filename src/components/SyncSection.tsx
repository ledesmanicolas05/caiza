import React from 'react';
import { ActivityIndicator, Alert, Share, StyleSheet, Text, View } from 'react-native';
import { Cloud, CloudOff, RefreshCw, Users } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { SyncStatus, useSync } from '../sync/SyncProvider';
import { colors, radius, spacing, type } from '../theme';
import { Chip, Surface } from './ui';

const STATUS_META: Record<SyncStatus, { label: string; color: string }> = {
  disabled: { label: '', color: colors.textMute },
  signedOut: { label: 'Solo en este teléfono', color: colors.textDim },
  noHousehold: { label: 'Falta crear o unirse a un hogar', color: colors.amber },
  syncing: { label: 'Sincronizando…', color: colors.blue },
  synced: { label: 'Sincronizado', color: colors.green },
  offline: { label: 'Sin conexión: se sube al volver', color: colors.amber },
};

/** "Sincronización en pareja" card in Ajustes. Signing in and joining happen in the welcome flow. */
export function SyncSection() {
  const sync = useSync();
  const { partner } = useFinance();

  if (sync.status === 'disabled' || !sync.householdId) return null;
  const meta = STATUS_META[sync.status];

  return (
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
                message: `Bajate Caiza, creá tu cuenta y elegí "Unirme con un código": ${sync.inviteCode}`,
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
              { text: 'Cerrar sesión', style: 'destructive', onPress: () => sync.signOut() },
            ])
          }
        />
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  text: { marginTop: spacing.md, lineHeight: 19 },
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
});
