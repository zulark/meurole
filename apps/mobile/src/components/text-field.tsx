import { colors, radii } from '@meurole/brand';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { fonts } from '@/theme/typography';
import { AppText } from './app-text';

interface TextFieldProps extends TextInputProps {
  label: string;
  hint?: string;
}

export function TextField({ label, hint, style, ...inputProps }: TextFieldProps) {
  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.nevoa}
        style={[styles.input, style]}
        {...inputProps}
      />
      {hint ? (
        <AppText variant="caption" color={colors.nevoa}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  input: {
    minHeight: 48,
    borderRadius: radii.medium,
    borderWidth: 1,
    borderColor: colors.linha,
    backgroundColor: colors.cracha,
    paddingHorizontal: 14,
    fontFamily: fonts.text,
    fontSize: 15,
    color: colors.grafite,
  },
});
