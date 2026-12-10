import { colors, radii } from '@meurole/brand';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './app-text';

interface QuantityStepperProps {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}

export function QuantityStepper({ label, value, max, onChange }: QuantityStepperProps) {
  const canDecrease = value > 0;
  const canIncrease = value < max;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remover ${label}`}
        disabled={!canDecrease}
        onPress={() => onChange(value - 1)}
        style={[styles.button, !canDecrease && styles.disabled]}
      >
        <AppText variant="bodyStrong">−</AppText>
      </Pressable>
      <AppText variant="bodyStrong" accessibilityLabel={`${value} ${label}`} style={styles.value}>
        {value}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Adicionar ${label}`}
        disabled={!canIncrease}
        onPress={() => onChange(value + 1)}
        style={[styles.button, styles.increase, !canIncrease && styles.disabled]}
      >
        <AppText variant="bodyStrong" color={colors.camarim}>
          +
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: {
    width: 44,
    height: 44,
    borderRadius: radii.medium,
    backgroundColor: colors.areia,
    alignItems: 'center',
    justifyContent: 'center',
  },
  increase: { backgroundColor: colors.grafite },
  disabled: { opacity: 0.35 },
  value: { minWidth: 20, textAlign: 'center' },
});
