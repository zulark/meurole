import { colors, radii, type StatusLabel, type StatusTone } from '@meurole/brand';
import { StyleSheet, View } from 'react-native';
import { AppText } from './app-text';

const tonePalette: Record<StatusTone, { background: string; text: string }> = {
  neutral: { background: colors.areia, text: colors.grafiteSuave },
  positive: { background: colors.cortinaClara, text: colors.cortina },
  attention: { background: colors.holofoteClaro, text: colors.holofoteEscuro },
  critical: { background: colors.alertaClaro, text: colors.alerta },
};

export function StatusPill({ status }: { status: StatusLabel }) {
  const palette = tonePalette[status.tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.background }]}>
      <AppText variant="label" color={palette.text} style={styles.text}>
        {status.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radii.small,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  text: { fontSize: 12, lineHeight: 16 },
});
