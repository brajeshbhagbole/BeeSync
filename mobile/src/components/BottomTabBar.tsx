import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BeeIcon, BeeIconName } from './BeeGraphics';
import { styles } from '../theme/styles';

export type BeeSyncTab = 'Overview' | 'Hives' | 'Inspection' | 'Move';
const items: { label: BeeSyncTab; icon: BeeIconName }[] = [
  { label: 'Overview', icon: 'overview' }, { label: 'Hives', icon: 'hives' },
  { label: 'Inspection', icon: 'inspect' }, { label: 'Move', icon: 'move' },
];
export function BottomTabBar({ selected, onSelect }: { selected: BeeSyncTab; onSelect: (tab: BeeSyncTab) => void }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 8) }]}>
    {items.map(item => {
      const active = selected === item.label;
      return <Pressable key={item.label} accessibilityRole="tab" accessibilityState={{ selected: active }}
        onPress={() => onSelect(item.label)} style={[styles.navItem, active && styles.navItemActive]}>
        <View style={[styles.navIcon, active && styles.navIconActive]}><BeeIcon name={item.icon} color={active ? '#173b2a' : '#7b887d'} size={19} /></View>
        <Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text>
      </Pressable>;
    })}
  </View>;
}
