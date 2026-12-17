import React from 'react';
import { Text, View } from 'react-native';
import { BeeIcon, BeeIconName } from './BeeGraphics';
import { styles } from '../theme/styles';

export function SectionIntro({ icon, title, description }: { icon: BeeIconName; title: string; description: string }) {
  return <View style={styles.sectionIntro}>
    <View style={styles.sectionIntroIcon}><BeeIcon name={icon} size={21} color="#8d5d16" /></View>
    <View style={styles.sectionIntroCopy}>
      <Text style={styles.sectionIntroTitle}>{title}</Text>
      <Text style={styles.sectionIntroText}>{description}</Text>
    </View>
  </View>;
}
