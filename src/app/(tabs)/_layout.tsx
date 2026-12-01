import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import React from 'react';
import { StyleSheet } from 'react-native';
import { FloatingDock } from '../../components/FloatingDock';
import { useSheets } from '../../context/SheetsContext';

/**
 * Headless Expo Router tabs: the (hidden) TabList declares the routes, and the
 * floating dock renders the visible buttons as TabTriggers.
 * activityEnabled hides inactive tabs with React Activity: their state is kept, but
 * their effects (like Kaisa's animation clock) pause while in the background.
 */
export default function TabsLayout() {
  const { openQuickAdd } = useSheets();
  return (
    <Tabs style={styles.fill} activityEnabled>
      <TabSlot style={styles.fill} />
      <TabList style={styles.hidden}>
        <TabTrigger name="inicio" href="/" />
        <TabTrigger name="movimientos" href="/movimientos" />
        <TabTrigger name="tarjetas" href="/tarjetas" />
        <TabTrigger name="pareja" href="/pareja" />
      </TabList>
      <FloatingDock onAdd={() => openQuickAdd()} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
});
