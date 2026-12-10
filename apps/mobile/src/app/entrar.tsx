import {
  ageOn,
  brazilianDateToIso,
  colors,
  maskCpfInput,
  maskDateInput,
  maskPhoneInput,
  phoneToE164,
  radii,
  signUpFieldPurposes,
  spacing,
} from '@meurole/brand';
import { isValidCpf } from '@meurole/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { LegalAcceptanceLabel } from '@/components/legal-acceptance-label';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Wordmark } from '@/components/wordmark';
import { api } from '@/lib/api';
import { recordLegalAcceptance } from '@/lib/legal-consents';
import { setSignUpInProgress } from '@/lib/sign-up-progress';
import { supabase } from '@/lib/supabase';

type Mode = 'signIn' | 'signUp';

// Confirmação de e-mail desligada no Supabase por enquanto: o envio confiável exige SMTP próprio.
// Para religar, descomente as linhas marcadas com "confirmação de e-mail" neste arquivo.
// Sem sessão logo após o cadastro, o aceite e o perfil ficam para o primeiro login
// (a tela /aceite e a aba Conta cuidam disso).

const authErrorMessages: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  // confirmação de e-mail
  // email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  user_already_exists: 'Já existe uma conta com este e-mail.',
  weak_password: 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.',
  over_email_send_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde alguns minutos.',
};

interface SignUpFields {
  fullName: string;
  cpf: string;
  birthDate: string;
  phone: string;
  password: string;
  passwordConfirmation: string;
  acceptedLegal: boolean;
}

function signUpProblem(fields: SignUpFields): string | null {
  if (fields.fullName.trim().split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
  if (!isValidCpf(fields.cpf)) return 'CPF inválido. Confira os números.';
  const birthDate = brazilianDateToIso(fields.birthDate);
  if (!birthDate) return 'Informe a data de nascimento no formato DD/MM/AAAA.';
  if (ageOn(birthDate, new Date()) < 18)
    return 'A conta é para maiores de 18 anos. Menores compram com um responsável.';
  if (!phoneToE164(fields.phone)) return 'Informe o celular com DDD.';
  if (fields.password.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (!/[a-zA-Z]/.test(fields.password) || !/\d/.test(fields.password))
    return 'Use letras e números na senha.';
  if (fields.password !== fields.passwordConfirmation) return 'As senhas não conferem.';
  if (!fields.acceptedLegal)
    return 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.';
  return null;
}

export default function SignInScreen() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('signIn');
  const [fullName, setFullName] = useState('');
  const [cpf, setCpf] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [passwordsVisible, setPasswordsVisible] = useState(false);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [marketing, setMarketing] = useState(false);
  // confirmação de e-mail
  // const [confirmationSent, setConfirmationSent] = useState(false);
  const isSignUp = mode === 'signUp';
  const passwordsDiffer = passwordConfirmation.length > 0 && password !== passwordConfirmation;

  const authenticate = useMutation({
    mutationFn: async () => {
      const credentials = { email: email.trim().toLowerCase(), password };
      if (!isSignUp) {
        const { error } = await supabase.auth.signInWithPassword(credentials);
        if (error)
          throw new Error(
            authErrorMessages[error.code ?? ''] ?? 'Não foi possível entrar. Tente novamente.',
          );
        return;
      }

      const problem = signUpProblem({
        fullName,
        cpf,
        birthDate,
        phone,
        password,
        passwordConfirmation,
        acceptedLegal,
      });
      if (problem) throw new Error(problem);

      setSignUpInProgress(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          ...credentials,
          options: { data: { full_name: fullName.trim() } },
        });
        if (error)
          throw new Error(authErrorMessages[error.code ?? ''] ?? 'Não foi possível criar a conta.');
        // confirmação de e-mail
        // if (!data.session) {
        //   setConfirmationSent(true);
        //   return;
        // }
        if (!data.session) return;

        // Aceite primeiro: é ele que libera o app. Se o perfil falhar (CPF já usado em outra
        // conta, por exemplo), a conta segue criada e a pessoa corrige os dados na aba Conta.
        queryClient.setQueryData(['me'], await recordLegalAcceptance(marketing));
        const { error: profileError } = await api.PUT('/v1/me/profile', {
          body: {
            fullName: fullName.trim().replace(/\s+/g, ' '),
            cpf,
            birthDate: brazilianDateToIso(birthDate)!,
            phone: phoneToE164(phone)!,
          },
        });
        await queryClient.invalidateQueries({ queryKey: ['me'] });
        if (profileError) router.navigate('/conta');
      } finally {
        setSignUpInProgress(false);
      }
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
            <AppText variant="title">{isSignUp ? 'Crie sua conta' : 'Entre na sua conta'}</AppText>
            <AppText color={colors.nevoa}>
              {isSignUp
                ? 'Seus dados ficam protegidos pela LGPD.'
                : 'Entre para ver seus ingressos.'}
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
              }}
              style={[styles.tab, mode === option && styles.tabSelected]}
            >
              <AppText variant="label" color={mode === option ? colors.grafite : colors.nevoa}>
                {option === 'signIn' ? 'Entrar' : 'Criar conta'}
              </AppText>
            </Pressable>
          ))}
        </View>

        {isSignUp ? (
          <>
            <TextField
              label="Nome completo"
              value={fullName}
              onChangeText={setFullName}
              autoComplete="name"
              textContentType="name"
            />
            <TextField
              label="CPF"
              value={cpf}
              onChangeText={(value) => setCpf(maskCpfInput(value))}
              keyboardType="number-pad"
              placeholder="000.000.000-00"
              hint={signUpFieldPurposes.cpf}
            />
            <TextField
              label="Data de nascimento"
              value={birthDate}
              onChangeText={(value) => setBirthDate(maskDateInput(value))}
              keyboardType="number-pad"
              placeholder="DD/MM/AAAA"
              autoComplete="birthdate-full"
              hint={signUpFieldPurposes.birthDate}
            />
            <TextField
              label="Celular"
              value={phone}
              onChangeText={(value) => setPhone(maskPhoneInput(value))}
              keyboardType="phone-pad"
              placeholder="(11) 99999-8888"
              autoComplete="tel-national"
              hint={signUpFieldPurposes.phone}
            />
          </>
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
          secureTextEntry={!passwordsVisible}
          autoCapitalize="none"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          hint={isSignUp ? 'Pelo menos 8 caracteres, com letras e números.' : undefined}
        />
        {isSignUp ? (
          <>
            <TextField
              label="Confirmar senha"
              value={passwordConfirmation}
              onChangeText={setPasswordConfirmation}
              secureTextEntry={!passwordsVisible}
              autoCapitalize="none"
              autoComplete="new-password"
              hint={passwordsDiffer ? 'As senhas não conferem.' : undefined}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setPasswordsVisible((visible) => !visible)}
              hitSlop={12}
            >
              <AppText variant="label" color={colors.nevoa}>
                {passwordsVisible ? 'Ocultar senhas' : 'Mostrar senhas'}
              </AppText>
            </Pressable>
            <View style={styles.consents}>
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
          </>
        ) : null}

        <MessageBox message={authenticate.error?.message ?? null} />
        {/* confirmação de e-mail
        <MessageBox
          tone="positive"
          message={
            confirmationSent
              ? 'Conta criada. Confirme pelo link que enviamos para o seu e-mail e depois entre aqui.'
              : null
          }
        /> */}
        <Button
          label={isSignUp ? 'Criar conta' : 'Entrar'}
          loading={authenticate.isPending}
          disabled={!email || !password || (isSignUp && !acceptedLegal)}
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
  consents: {
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    borderWidth: 1,
    borderColor: colors.linha,
    backgroundColor: colors.cracha,
  },
});
