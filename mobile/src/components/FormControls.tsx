import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { styles } from '../theme/styles';
import { BeeIcon, BeeIconName } from './BeeGraphics';

export function Field({ label, value, onChangeText, keyboardType = 'default', multiline = false, editable = true }: {
  label: string; value: string; onChangeText: (value: string) => void;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad'; multiline?: boolean; editable?: boolean;
}) {
  return <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} keyboardType={keyboardType} editable={editable}
      multiline={multiline} placeholderTextColor="#91a097" style={[styles.input, multiline && styles.multiline]} />
  </View>;
}

export function Button({ title, onPress, secondary = false, disabled = false, icon }: {
  title: string; onPress: () => void; secondary?: boolean; disabled?: boolean; icon?: BeeIconName;
}) {
  return <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [
    styles.button, secondary && styles.secondaryButton, disabled && styles.disabled, pressed && styles.pressed,
  ]}>
    <View style={styles.buttonContent}>{icon && <BeeIcon name={icon} size={17} color="#173b2a" />}<Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{title}</Text></View>
  </Pressable>;
}
