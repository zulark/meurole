import { colors } from '@meurole/brand';
import { router } from 'expo-router';
import { AppText } from './app-text';

export function LegalAcceptanceLabel() {
  return (
    <AppText variant="body">
      Li e aceito os{' '}
      <AppText
        variant="bodyStrong"
        color={colors.holofoteEscuro}
        accessibilityRole="link"
        onPress={() => router.push('/termos')}
        style={{ textDecorationLine: 'underline' }}
      >
        Termos de Uso
      </AppText>{' '}
      e a{' '}
      <AppText
        variant="bodyStrong"
        color={colors.holofoteEscuro}
        accessibilityRole="link"
        onPress={() => router.push('/privacidade')}
        style={{ textDecorationLine: 'underline' }}
      >
        Política de Privacidade
      </AppText>
      .
    </AppText>
  );
}
