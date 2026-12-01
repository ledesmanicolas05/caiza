import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CardDetailSheet } from './src/components/CardDetailSheet';
import { CardFormSheet } from './src/components/CardFormSheet';
import { FloatingDock } from './src/components/FloatingDock';
import { KaisaAvatar } from './src/components/KaisaAvatar';
import { KaisaSheet } from './src/components/KaisaSheet';
import { QuickAddSheet } from './src/components/QuickAddSheet';
import { FinanceProvider, useFinance } from './src/context/FinanceContext';
import { SheetsApi, SheetsContext } from './src/context/SheetsContext';
import { CardsScreen } from './src/screens/CardsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { colors, type } from './src/theme';
import type { Expense, MovementsPreset, TabKey } from './src/types';

const TABS: TabKey[] = ['inicio', 'buscar', 'tarjetas', 'pareja'];

function Shell() {
  const { ready } = useFinance();
  const [tab, setTab] = useState<TabKey>('inicio');
  const fade = useState(() => new Animated.Value(1))[0];

  // `session` changes on every open so each sheet remounts with fresh state.
  const [quickAdd, setQuickAdd] = useState<{ open: boolean; expense?: Expense; session: number }>({ open: false, session: 0 });
  const [kaisa, setKaisa] = useState<{ open: boolean; prompt?: string; session: number }>({ open: false, session: 0 });
  const [cardDetail, setCardDetail] = useState<string | undefined>();
  const [cardForm, setCardForm] = useState<{ open: boolean; id?: string; session: number }>({ open: false, session: 0 });
  const openCardForm = (id?: string) => setCardForm((s) => ({ open: true, id, session: s.session + 1 }));

  const sheets = useMemo<SheetsApi>(
    () => ({
      openQuickAdd: (expense) => setQuickAdd((s) => ({ open: true, expense, session: s.session + 1 })),
      openKaisa: (prompt) => setKaisa((s) => ({ open: true, prompt, session: s.session + 1 })),
      openCardDetail: (id) => setCardDetail(id),
    }),
    [],
  );

  // Jumping to Movimientos with filters remounts it (new key) so the preset applies cleanly.
  const [movements, setMovements] = useState<{ preset?: MovementsPreset; session: number }>({ session: 0 });
  const openMovements = (preset: MovementsPreset) => {
    setMovements((m) => ({ preset, session: m.session + 1 }));
    changeTab('buscar');
  };

  const changeTab = (next: TabKey) => {
    if (next === tab) return;
    fade.setValue(0);
    setTab(next);
  };

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [tab, fade]);

  if (!ready) {
    return (
      <View style={[styles.root, styles.center]}>
        <KaisaAvatar mood="neutral" size={120} />
        <Text style={[type.small, { marginTop: 14 }]}>Kaisa está ordenando las cuentas…</Text>
      </View>
    );
  }

  return (
    <SheetsContext.Provider value={sheets}>
      <View style={styles.root}>
        {TABS.map((key) => (
          <Animated.View
            key={key}
            style={[StyleSheet.absoluteFill, { opacity: key === tab ? fade : 0 }, key !== tab && styles.hidden]}
            pointerEvents={key === tab ? 'auto' : 'none'}
          >
            {key === 'inicio' && <HomeScreen onNavigate={changeTab} onOpenMovements={openMovements} />}
            {key === 'buscar' && <SearchScreen key={`mov-${movements.session}`} preset={movements.preset} />}
            {key === 'tarjetas' && <CardsScreen onAddCard={() => openCardForm()} />}
            {key === 'pareja' && <ProfileScreen />}
          </Animated.View>
        ))}

        <FloatingDock active={tab} onChange={changeTab} onAdd={() => sheets.openQuickAdd()} />

        <QuickAddSheet
          key={`add-${quickAdd.session}`}
          visible={quickAdd.open} editing={quickAdd.expense} onClose={() => setQuickAdd((s) => ({ ...s, open: false }))} />
        <KaisaSheet
          key={`kaisa-${kaisa.session}`}
          visible={kaisa.open}
          initialPrompt={kaisa.prompt}
          onClose={() => setKaisa((s) => ({ ...s, open: false }))}
        />
        <CardDetailSheet
          cardId={cardDetail}
          onClose={() => setCardDetail(undefined)}
          onEdit={(id) => {
            setCardDetail(undefined);
            setTimeout(() => openCardForm(id), 250);
          }}
        />
        <CardFormSheet
          key={`card-${cardForm.session}`}
          visible={cardForm.open} cardId={cardForm.id} onClose={() => setCardForm((s) => ({ ...s, open: false }))} />
      </View>
    </SheetsContext.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <FinanceProvider>
        <StatusBar style="light" />
        <Shell />
      </FinanceProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  hidden: { display: 'none' },
});
