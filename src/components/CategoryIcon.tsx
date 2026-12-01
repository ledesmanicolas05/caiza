import React from 'react';
import { Text, View } from 'react-native';
import type { CategoryId, Partner } from '../types';
import { getCategory } from '../utils/categories';

export function CategoryIcon({ category, size = 42 }: { category: CategoryId; size?: number }) {
  const meta = getCategory(category);
  const { Icon } = meta;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.36,
        backgroundColor: `${meta.color}1F`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={size * 0.46} color={meta.color} strokeWidth={2.2} />
    </View>
  );
}

export function PartnerAvatar({ partner, size = 36, ring }: { partner: Partner; size?: number; ring?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `${partner.color}33`,
        borderWidth: ring ? 2 : 0,
        borderColor: partner.color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: size * 0.5 }}>{partner.avatar}</Text>
    </View>
  );
}
