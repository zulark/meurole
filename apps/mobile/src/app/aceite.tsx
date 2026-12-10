import {
  colors,
  formatLegalVersion,
  privacyPolicy,
  signUpFieldPurposes,
  termsOfUse,
} from '@meurole/brand';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { LegalAcceptanceLabel } from '@/components/legal-acceptance-label';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { Wordmark } from '@/components/wordmark';
import { errorMessageOf } from '@/lib/api';
import { recordLegalAcceptance } from '@/lib/legal-consents';
import { supabase } from '@/lib/supabase';

export default function AcceptanceScreen() {
  const queryClient = useQueryClient();
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const accept = useMutation({
    mutationFn: () => recordLegalAcceptance(marketing),
    onSuccess: (me) => queryClient.setQueryData(['me'], me),
  });

  return (
    <Screen edges={['top', 'bottom']}>
      <Wordmark />
      <View style={styles.texts}>
        <AppText variant="title">Termos e privacidade</AppText>
        <AppText color={colors.grafiteSuave}>
          Antes de continuar, leia e aceite a versão vigente dos Termos de Uso (
          {formatLegalVersion(termsOfUse.version)}) e da Política de Privacidade (
          {formatLegalVersion(privacyPolicy.version)}). Eles explicam as regras da plataforma e como
          tratamos seus dados pessoais.
        </AppText>
      </View>
      <View style={styles.card}>
        <Checkbox
          checked={acceptedLegal}
          onChange={setAcceptedLegal}
          accessibilityLabel="Aceito os Termos de Uso e a Política de Privacidade"
          label={<LegalAcceptanceLabel />}
        />
        <Checkbox
          checked={marketing}
          onChange={setMarketing}
          accessibilityLabel="Quero receber novidades e ofertas"
          label="Novidades e ofertas"
          hint={signUpFieldPurposes.marketing}
        />
      </View>
      <MessageBox message={accept.error ? errorMessageOf(accept.error) : null} />
      <Button
        label="Continuar"
        disabled={!acceptedLegal}
        loading={accept.isPending}
        onPress={() => accept.mutate()}
      />
      <Button label="Sair sem aceitar" variant="quiet" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  texts: { gap: 8 },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.linha,
    backgroundColor: colors.cracha,
  },
});
