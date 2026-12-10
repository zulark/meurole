import { colors, radii } from '@meurole/brand';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './app-text';

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  accessibilityLabel: string;
  hint?: string;
}

export function Checkbox({ checked, onChange, label, accessibilityLabel, hint }: CheckboxProps) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <View style={styles.mark} /> : null}
      </View>
      <View style={styles.texts}>
        {typeof label === 'string' ? <AppText variant="bodyStrong">{label}</AppText> : label}
        {hint ? (
          <AppText variant="caption" color={colors.nevoa}>
            {hint}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44 },
  box: {
    width: 22,
    height: 22,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.grafite,
    backgroundColor: colors.cracha,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.holofote, borderColor: colors.holofote },
  mark: { width: 10, height: 10, borderRadius: radii.small / 4, backgroundColor: colors.grafite },
  texts: { flex: 1, gap: 2 },
});
