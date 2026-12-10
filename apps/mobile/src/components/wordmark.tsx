import { colors } from '@meurole/brand';
import { Text } from 'react-native';
import { fonts } from '@/theme/typography';

export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontFamily: fonts.display,
        fontSize: size,
        letterSpacing: -size * 0.04,
        color: colors.grafite,
      }}
    >
      meurolê<Text style={{ color: colors.holofote }}>.</Text>
    </Text>
  );
}
