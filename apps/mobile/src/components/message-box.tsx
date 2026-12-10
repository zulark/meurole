import { colors, radii } from '@meurole/brand';
import { StyleSheet, View } from 'react-native';
import { AppText } from './app-text';

export function MessageBox({
  message,
  tone = 'critical',
}: {
  message: string | null;
  tone?: 'critical' | 'positive' | 'neutral';
}) {
  if (!message) return null;
  const palette = {
    critical: { background: colors.alertaClaro, text: colors.alerta },
    positive: { background: colors.cortinaClara, text: colors.cortina },
    neutral: { background: colors.areia, text: colors.grafiteSuave },
  }[tone];
  return (
    <View accessibilityRole="alert" style={[styles.box, { backgroundColor: palette.background }]}>
      <AppText variant="body" color={palette.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radii.medium, paddingHorizontal: 14, paddingVertical: 12 },
});
