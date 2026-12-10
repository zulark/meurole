import { colors } from '@meurole/brand';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { fonts } from '@/theme/typography';

const variants = StyleSheet.create({
  hero: { fontFamily: fonts.display, fontSize: 40, lineHeight: 40, letterSpacing: -1.6 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 30, letterSpacing: -1 },
  heading: { fontFamily: fonts.display, fontSize: 20, lineHeight: 22, letterSpacing: -0.6 },
  body: { fontFamily: fonts.text, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.textSemiBold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.textSemiBold, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.text, fontSize: 12, lineHeight: 17 },
  mono: { fontFamily: fonts.monoSemiBold, fontSize: 13, lineHeight: 18 },
});

export type TextVariant = keyof typeof variants;

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: string;
}

export function AppText({
  variant = 'body',
  color = colors.grafite,
  style,
  ...textProps
}: AppTextProps) {
  return <Text style={[variants[variant], { color }, style]} {...textProps} />;
}
