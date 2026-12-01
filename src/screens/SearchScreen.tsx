import React, { useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bug, Search, X } from 'lucide-react-native';
import { ExpenseRow } from '../components/ExpenseRow';
import { KaisaAvatar } from '../components/KaisaAvatar';
import { SpendingCalendar } from '../components/SpendingCalendar';
import { Chip, ScalePress, Segmented } from '../components/ui';
import { useFinance } from '../context/FinanceContext';
import { useSheets } from '../context/SheetsContext';
import { colors, DOCK_SPACE, radius, spacing, type } from '../theme';
import type { CategoryId, Expense, Horizon, MovementsPreset, PartnerId, PaymentMethod } from '../types';
import { CATEGORIES, getCategory, HORIZON_LABELS, PAYMENT_LABELS } from '../utils/categories';
import { incomeRatio, shareFactor } from '../utils/finance';
import { formatDateShort, formatMoney } from '../utils/format';

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Movimientos: every expense as a searchable list grouped by day, or as a spending calendar. */
export function SearchScreen({ preset }: { preset?: MovementsPreset }) {
  const insets = useSafeAreaInsets();
  const { state } = useFinance();
  const { openQuickAdd } = useSheets();
  const [mode, setMode] = useState<'lista' | 'calendario'>(preset?.mode ?? 'lista');
  const [query, setQuery] = useState('');
  const [who, setWho] = useState<PartnerId | null>(null);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [horizon, setHorizon] = useState<Horizon | null>(preset?.horizon ?? null);
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [onlyHormiga, setOnlyHormiga] = useState(!!preset?.hormiga);
  const ratio = incomeRatio(state);
  const [p1, p2] = state.partners;

  const results = useMemo(() => {
    const q = normalize(query.trim());
    return state.expenses
      .filter((e) => {
        if (who && e.paidBy !== who) return false;
        if (method && e.paymentMethod !== method) return false;
        if (horizon && e.horizon !== horizon) return false;
        if (category && e.category !== category) return false;
        if (onlyHormiga && !e.isHormiga) return false;
        if (!q) return true;
        const card = e.cardId ? (state.cards.find((c) => c.id === e.cardId)?.name ?? '') : '';
        return normalize(`${e.description} ${getCategory(e.category).label} ${card}`).includes(q);
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [state, query, who, method, horizon, category, onlyHormiga]);

  const sections = useMemo(() => {
    const groups: { title: string; total: number; data: Expense[] }[] = [];
    let current: (typeof groups)[number] | undefined;
    let currentKey = '';
    for (const e of results) {
      const k = dayKey(e.date);
      if (k !== currentKey) {
        current = { title: formatDateShort(e.date), total: 0, data: [] };
        groups.push(current);
        currentKey = k;
      }
      current!.data.push(e);
      current!.total += e.amount;
    }
    return groups;
  }, [results]);

  const total = results.reduce((s, e) => s + e.amount, 0);
  const activeFilters = [who, method, horizon, category].filter(Boolean).length + (onlyHormiga ? 1 : 0);

  const clear = () => {
    setQuery('');
    setWho(null);
    setMethod(null);
    setHorizon(null);
    setCategory(null);
    setOnlyHormiga(false);
  };

  const toggle = <T,>(value: T, current: T | null, set: (v: T | null) => void) => set(current === value ? null : value);

  const top = (
    <View>
      <Text style={[type.title, { marginBottom: spacing.lg }]}>Movimientos</Text>
      <Segmented
        options={[
          { key: 'lista', label: 'Lista' },
          { key: 'calendario', label: 'Calendario' },
        ]}
        value={mode}
        onChange={setMode}
      />
    </View>
  );

  if (mode === 'calendario') {
    return (
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.xl, paddingBottom: DOCK_SPACE + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {top}
        <View style={{ marginTop: spacing.lg }}>
          <SpendingCalendar />
        </View>
      </ScrollView>
    );
  }

  const header = (
    <View style={{ marginBottom: spacing.sm }}>
      {top}
      <View style={styles.searchBox}>
        <Search size={18} color={colors.textMute} strokeWidth={2.4} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar comercio, nota o categoría"
          placeholderTextColor={colors.textMute}
          style={styles.searchInput}
          returnKeyType="search"
          selectionColor={colors.green}
          autoCorrect={false}
        />
        {query.length > 0 && (
          <ScalePress onPress={() => setQuery('')} style={styles.clearBtn}>
            <X size={14} color={colors.textDim} strokeWidth={2.6} />
          </ScalePress>
        )}
      </View>

      <FilterRow>
        <Chip
          compact
          label="Hormiga"
          icon={<Bug size={14} color={onlyHormiga ? colors.amber : colors.textMute} strokeWidth={2.3} />}
          selected={onlyHormiga}
          tint={colors.amber}
          onPress={() => setOnlyHormiga(!onlyHormiga)}
        />
        <Chip compact label={`${p1.avatar} ${p1.name}`} selected={who === 'p1'} onPress={() => toggle<PartnerId>('p1', who, setWho)} />
        <Chip compact label={`${p2.avatar} ${p2.name}`} selected={who === 'p2'} onPress={() => toggle<PartnerId>('p2', who, setWho)} />
        <View style={styles.sep} />
        {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
          <Chip key={m} compact label={PAYMENT_LABELS[m]} selected={method === m} onPress={() => toggle(m, method, setMethod)} />
        ))}
        <View style={styles.sep} />
        {(Object.keys(HORIZON_LABELS) as Horizon[]).map((h) => (
          <Chip key={h} compact label={HORIZON_LABELS[h]} selected={horizon === h} onPress={() => toggle(h, horizon, setHorizon)} />
        ))}
      </FilterRow>
      <FilterRow>
        {CATEGORIES.map((c) => (
          <Chip
            key={c.id}
            compact
            label={c.label}
            tint={c.color}
            icon={<c.Icon size={13} color={category === c.id ? c.color : colors.textMute} strokeWidth={2.3} />}
            selected={category === c.id}
            onPress={() => toggle(c.id, category, setCategory)}
          />
        ))}
      </FilterRow>

      <View style={styles.summary}>
        <Text style={type.small}>
          {results.length} {results.length === 1 ? 'movimiento' : 'movimientos'} · <Text style={{ color: colors.text, fontWeight: '700' }}>{formatMoney(total)}</Text>
        </Text>
        {activeFilters > 0 || query ? (
          <Text onPress={clear} style={[type.small, { color: colors.text }]}>
            Limpiar{activeFilters > 0 ? ` (${activeFilters})` : ''}
          </Text>
        ) : null}
      </View>
    </View>
  );

  return (
    <SectionList
      sections={sections}
      keyExtractor={(e) => e.id}
      ListHeaderComponent={header}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.xl, paddingBottom: DOCK_SPACE + insets.bottom }}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          <Text style={styles.sectionTotal}>{formatMoney(section.total)}</Text>
        </View>
      )}
      renderItem={({ item }) => (
        <ExpenseRow
          expense={item}
          share={state.viewMode === 'pareja' ? 1 : shareFactor(item, state.viewMode, ratio) || 1}
          onPress={() => openQuickAdd(item)}
        />
      )}
      ListEmptyComponent={
        <View style={styles.empty}>
          <KaisaAvatar mood="thoughtful" size={110} />
          <Text style={[type.body, { marginTop: spacing.md }]}>Sin resultados</Text>
          <Text style={[type.small, { marginTop: 4, textAlign: 'center' }]}>No hay movimientos con esos filtros.</Text>
        </View>
      }
    />
  );
}

function FilterRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginTop: spacing.md, marginHorizontal: -spacing.xl }}
      contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.xl, alignItems: 'center' }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radius.squircle,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    height: 50,
    marginTop: spacing.lg,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15.5 },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.card2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sep: { width: 1, height: 20, backgroundColor: colors.borderStrong, marginHorizontal: 2 },
  summary: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sectionTitle: { color: colors.textDim, fontSize: 13, fontWeight: '700' },
  sectionTotal: { color: colors.textMute, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', paddingVertical: spacing.xxl * 2, paddingHorizontal: spacing.xl },
});
