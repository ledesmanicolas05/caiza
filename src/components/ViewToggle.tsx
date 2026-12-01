import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { useFinance } from '../context/FinanceContext';
import type { ViewMode } from '../types';
import { Segmented } from './ui';

/** Top segmented toggle: combined household or each partner's share. */
export function ViewToggle({ style }: { style?: StyleProp<ViewStyle> }) {
  const { state, setView } = useFinance();
  const [p1, p2] = state.partners;
  return (
    <Segmented<ViewMode>
      style={style}
      options={[
        { key: 'pareja', label: 'En pareja' },
        { key: 'p1', label: `${p1.avatar} ${p1.name}` },
        { key: 'p2', label: `${p2.avatar} ${p2.name}` },
      ]}
      value={state.viewMode}
      onChange={setView}
    />
  );
}
