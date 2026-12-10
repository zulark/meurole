import { colors, radii } from '@meurole/brand';
import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';
import { AppText } from './app-text';

const variantStyles = {
  primary: { background: colors.holofote, pressed: colors.holofoteEscuro, text: colors.grafite },
  secondary: { background: colors.grafite, pressed: colors.grafiteSuave, text: colors.camarim },
  quiet: { background: colors.areia, pressed: colors.linha, text: colors.grafite },
  danger: { background: colors.alertaClaro, pressed: colors.linha, text: colors.alerta },
} as const;

interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: keyof typeof variantStyles;
  loading?: boolean;
}

export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled,
  style,
  ...pressableProps
}: ButtonProps) {
  const palette = variantStyles[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={(state) => [
        styles.base,
        {
          backgroundColor: state.pressed ? palette.pressed : palette.background,
          opacity: isDisabled ? 0.6 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...pressableProps}
    >
      {loading ? <ActivityIndicator color={palette.text} /> : null}
      <AppText variant="bodyStrong" color={palette.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    borderRadius: radii.medium,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
