import { colors, radii, spacing } from '@meurole/brand';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Wordmark } from '@/components/wordmark';
import { api } from '@/lib/api';
import { supabase } from '@/lib/supabase';

type Mode = 'signIn' | 'signUp';

const authErrorMessages: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  user_already_exists: 'Já existe uma conta com este e-mail.',
  weak_password: 'Use uma senha com pelo menos 8 caracteres.',
  over_email_send_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
};

export default function SignInScreen() {
  const [mode, setMode] = useState<Mode>('signIn');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmationSent, setConfirmationSent] = useState(false);

  const authenticate = useMutation({
    mutationFn: async () => {
      const credentials = { email: email.trim().toLowerCase(), password };
      if (mode === 'signIn') {
        const { error } = await supabase.auth.signInWithPassword(credentials);
        if (error)
          throw new Error(
            authErrorMessages[error.code ?? ''] ?? 'Não foi possível entrar. Tente novamente.',
          );
        return;
      }
      if (fullName.trim().length < 3) throw new Error('Informe seu nome completo.');
      const { data, error } = await supabase.auth.signUp({
        ...credentials,
        options: { data: { full_name: fullName.trim() } },
      });
      if (error)
        throw new Error(authErrorMessages[error.code ?? ''] ?? 'Não foi possível criar a conta.');
      if (!data.session) {
        setConfirmationSent(true);
        return;
      }
      await api.PUT('/v1/me/profile', { body: { fullName: fullName.trim() } });
    },
  });

  return (
    <KeyboardAvoidingView
      style={styles.flexOne}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen edges={['top', 'bottom']}>
        <View style={styles.topRow}>
          <Wordmark />
          <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={12}>
            <AppText variant="label" color={colors.nevoa}>
              Fechar
            </AppText>
          </Pressable>
        </View>

        <View style={styles.lanyardArea}>
          <View style={styles.lanyard} />
          <View style={styles.pass}>
            <View style={styles.hole} />
            <AppText variant="title">
              {mode === 'signIn' ? 'Entre na sua conta' : 'Crie sua conta'}
            </AppText>
            <AppText color={colors.nevoa}>
              {mode === 'signIn' ? 'Entre para ver seus ingressos.' : 'Leva menos de um minuto.'}
            </AppText>
          </View>
        </View>

        <View accessibilityRole="tablist" style={styles.tabs}>
          {(['signIn', 'signUp'] as const).map((option) => (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === option }}
              onPress={() => {
                setMode(option);
                authenticate.reset();
                setConfirmationSent(false);
              }}
              style={[styles.tab, mode === option && styles.tabSelected]}
            >
              <AppText variant="label" color={mode === option ? colors.grafite : colors.nevoa}>
                {option === 'signIn' ? 'Entrar' : 'Criar conta'}
              </AppText>
            </Pressable>
          ))}
        </View>

        {mode === 'signUp' ? (
          <TextField
            label="Nome completo"
            value={fullName}
            onChangeText={setFullName}
            autoComplete="name"
          />
        ) : null}
        <TextField
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <TextField
          label="Senha"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
          hint={mode === 'signUp' ? 'Pelo menos 8 caracteres.' : undefined}
        />

        <MessageBox message={authenticate.error?.message ?? null} />
        <MessageBox
          tone="positive"
          message={
            confirmationSent
              ? 'Conta criada. Confirme pelo link que enviamos para o seu e-mail e depois entre aqui.'
              : null
          }
        />
        <Button
          label={mode === 'signIn' ? 'Entrar' : 'Criar conta'}
          loading={authenticate.isPending}
          disabled={!email || password.length < 8}
          onPress={() => authenticate.mutate()}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1, backgroundColor: colors.camarim },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lanyardArea: { alignItems: 'center' },
  lanyard: { width: 24, height: 40, backgroundColor: colors.holofote },
  pass: {
    width: '100%',
    marginTop: -6,
    gap: 6,
    padding: spacing.five,
    paddingTop: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
    alignItems: 'center',
  },
  hole: {
    width: 44,
    height: 11,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.grafite,
    backgroundColor: colors.areia,
    marginBottom: spacing.two,
  },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radii.medium,
    backgroundColor: colors.areia,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSelected: { backgroundColor: colors.cracha },
});
