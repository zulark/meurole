import {
  brazilianDateToIso,
  colors,
  formatCents,
  formatLegalVersion,
  formatSessionDate,
  legalContact,
  maskCpfInput,
  maskDateInput,
  maskPhoneInput,
  orderStatusLabels,
  phoneToE164,
  radii,
  spacing,
  statusLabelOf,
} from '@meurole/brand';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  Share,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { StatusPill } from '@/components/status-pill';
import { TextField } from '@/components/text-field';
import { api, errorMessageOf, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { recordMarketingConsent } from '@/lib/legal-consents';
import { supabase } from '@/lib/supabase';

export default function AccountScreen() {
  const { session } = useAuth();
  return (
    <Screen>
      <AppText variant="hero">Conta</AppText>
      {session ? (
        <SignedInAccount />
      ) : (
        <SignInPrompt
          title="Entre para comprar"
          description="Com a conta você compra ingressos, guarda as credenciais e acompanha reembolsos."
        />
      )}
    </Screen>
  );
}

function SignedInAccount() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: () => unwrap(api.GET('/v1/me')) });
  const orders = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => unwrap(api.GET('/v1/me/orders')),
  });
  const [editedFullName, setFullName] = useState<string | null>(null);
  const [editedPhone, setPhone] = useState<string | null>(null);
  const [editedBirthDate, setBirthDate] = useState<string | null>(null);
  const [cpf, setCpf] = useState('');
  const profileData = me.data?.profile;
  const fullName = editedFullName ?? profileData?.fullName ?? '';
  const phone = editedPhone ?? maskPhoneInput((profileData?.phone ?? '').replace(/^\+55/, ''));
  const birthDate =
    editedBirthDate ?? (profileData?.birthDate ? isoToBrazilianDate(profileData.birthDate) : '');

  const saveProfile = useMutation({
    mutationFn: () => {
      const phoneInE164 = phoneToE164(phone);
      const birthDateIso = brazilianDateToIso(birthDate);
      if (phone && !phoneInE164) throw new Error('Informe o celular com DDD.');
      if (birthDate && !birthDateIso) throw new Error('Data de nascimento inválida (DD/MM/AAAA).');
      return unwrap(
        api.PUT('/v1/me/profile', {
          body: {
            fullName: fullName.trim(),
            ...(cpf.trim() ? { cpf: cpf.trim() } : {}),
            ...(phoneInE164 ? { phone: phoneInE164 } : {}),
            ...(birthDateIso ? { birthDate: birthDateIso } : {}),
          },
        }),
      );
    },
    onSuccess: (updatedMe) => {
      setCpf('');
      queryClient.setQueryData(['me'], updatedMe);
    },
  });

  const exportData = useMutation({
    mutationFn: async () => {
      const data = await unwrap(api.GET('/v1/me/data-export'));
      await Share.share({
        title: 'Meus dados no MeuRolê',
        message: JSON.stringify(data, null, 2),
      });
    },
  });

  const [deletionOpen, setDeletionOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const deleteAccount = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/deletion', { body: { confirmEmail: confirmEmail.trim().toLowerCase() } }),
      ),
    onSuccess: async () => {
      await supabase.auth.signOut();
      Alert.alert(
        'Conta excluída',
        'Apagamos seus dados pessoais. Pedidos e pagamentos ficam guardados sem identificar você, pelo prazo que a lei exige.',
      );
    },
  });

  const toggleMarketing = useMutation({
    mutationFn: (granted: boolean) => recordMarketingConsent(granted),
    onSuccess: (updatedMe) => queryClient.setQueryData(['me'], updatedMe),
  });

  if (me.isPending) return <ActivityIndicator color={colors.holofote} />;
  if (me.isError) return <MessageBox message={errorMessageOf(me.error)} />;

  const profile = me.data.profile;
  const profileIncomplete = !profile?.fullName || !profile.cpfMasked;

  return (
    <>
      <View style={styles.card}>
        <AppText variant="label" color={colors.nevoa}>
          {me.data.email}
        </AppText>
        {profileIncomplete ? (
          <MessageBox
            tone="neutral"
            message="Complete nome e CPF para poder comprar. O CPF identifica o titular na portaria."
          />
        ) : null}
        <TextField
          label="Nome completo"
          value={fullName}
          onChangeText={setFullName}
          autoComplete="name"
        />
        <TextField
          label="CPF"
          value={cpf}
          onChangeText={(value) => setCpf(maskCpfInput(value))}
          keyboardType="number-pad"
          placeholder={profile?.cpfMasked ?? '000.000.000-00'}
          hint={
            profile?.cpfMasked
              ? `Cadastrado: ${profile.cpfMasked}. Preencha só para trocar.`
              : undefined
          }
        />
        <TextField
          label="Data de nascimento"
          value={birthDate}
          onChangeText={(value) => setBirthDate(maskDateInput(value))}
          keyboardType="number-pad"
          placeholder="DD/MM/AAAA"
        />
        <TextField
          label="Celular"
          value={phone}
          onChangeText={(value) => setPhone(maskPhoneInput(value))}
          keyboardType="phone-pad"
          placeholder="(11) 99999-8888"
        />
        <MessageBox message={saveProfile.error ? errorMessageOf(saveProfile.error) : null} />
        <MessageBox tone="positive" message={saveProfile.isSuccess ? 'Perfil salvo.' : null} />
        <Button
          label="Salvar perfil"
          variant="secondary"
          disabled={fullName.trim().length < 3}
          loading={saveProfile.isPending}
          onPress={() => saveProfile.mutate()}
        />
      </View>

      <View style={styles.section}>
        <AppText variant="heading">Pedidos</AppText>
        {orders.isPending ? <ActivityIndicator color={colors.holofote} /> : null}
        {orders.isSuccess && orders.data.length === 0 ? (
          <AppText color={colors.nevoa}>Nenhum pedido ainda.</AppText>
        ) : null}
        {(orders.data ?? []).map((order) => (
          <Link key={order.id} href={`/pedido/${order.id}`} asChild>
            <Pressable
              accessibilityRole="link"
              style={({ pressed }) => [styles.orderRow, pressed && styles.pressed]}
            >
              <View style={styles.flexOne}>
                <AppText variant="bodyStrong" numberOfLines={1}>
                  {order.event.title}
                </AppText>
                <AppText variant="caption" color={colors.nevoa}>
                  {formatSessionDate(order.session.startsAt)} · {formatCents(order.totalCents)}
                </AppText>
              </View>
              <StatusPill status={statusLabelOf(orderStatusLabels, order.status)} />
            </Pressable>
          </Link>
        ))}
      </View>

      <View style={styles.card}>
        <AppText variant="heading">Privacidade</AppText>
        <View style={styles.switchRow}>
          <View style={styles.flexOne}>
            <AppText variant="bodyStrong">Novidades e ofertas</AppText>
            <AppText variant="caption" color={colors.nevoa}>
              E-mails sobre eventos. Opcional; dá para desligar quando quiser.
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Receber novidades e ofertas"
            value={me.data.legal.marketing}
            disabled={toggleMarketing.isPending}
            onValueChange={(granted) => toggleMarketing.mutate(granted)}
            trackColor={{ true: colors.holofote, false: colors.linha }}
            thumbColor={colors.cracha}
          />
        </View>
        <MessageBox
          message={toggleMarketing.error ? errorMessageOf(toggleMarketing.error) : null}
        />
        <Pressable accessibilityRole="link" onPress={() => router.push('/termos')} hitSlop={8}>
          <AppText variant="bodyStrong">
            Termos de Uso{' '}
            <AppText variant="caption" color={colors.nevoa}>
              {me.data.legal.termsOfUseVersion
                ? `aceitos em ${formatLegalVersion(me.data.legal.termsOfUseVersion)}`
                : 'não aceitos'}
            </AppText>
          </AppText>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => router.push('/privacidade')} hitSlop={8}>
          <AppText variant="bodyStrong">
            Política de Privacidade{' '}
            <AppText variant="caption" color={colors.nevoa}>
              {me.data.legal.privacyPolicyVersion
                ? `aceita em ${formatLegalVersion(me.data.legal.privacyPolicyVersion)}`
                : 'não aceita'}
            </AppText>
          </AppText>
        </Pressable>
        <AppText variant="caption" color={colors.grafiteSuave}>
          Pela LGPD, você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados.
          Escreva para{' '}
          <AppText
            variant="caption"
            color={colors.holofoteEscuro}
            accessibilityRole="link"
            onPress={() => Linking.openURL(`mailto:${legalContact.privacyEmail}`)}
          >
            {legalContact.privacyEmail}
          </AppText>
          . Respondemos em até 15 dias.
        </AppText>
      </View>

      <View style={styles.card}>
        <AppText variant="heading">Seus dados</AppText>
        <AppText variant="caption" color={colors.grafiteSuave}>
          Conta, consentimentos, pedidos, ingressos e reembolsos em formato JSON, para guardar ou
          levar para outro serviço.
        </AppText>
        <MessageBox message={exportData.error ? errorMessageOf(exportData.error) : null} />
        <Button
          label="Exportar meus dados"
          variant="secondary"
          loading={exportData.isPending}
          onPress={() => exportData.mutate()}
        />
        {deletionOpen ? (
          <>
            <AppText variant="bodyStrong" color={colors.alerta}>
              Excluir conta
            </AppText>
            <AppText variant="caption" color={colors.grafiteSuave}>
              Apagamos nome, CPF, celular, data de nascimento e e-mail. Pedidos e pagamentos ficam
              guardados sem identificar você. Não dá para desfazer. Antes, resolva ingressos para
              eventos futuros, pedidos aguardando pagamento e reembolsos em andamento.
            </AppText>
            <TextField
              label="Digite seu e-mail para confirmar"
              value={confirmEmail}
              onChangeText={setConfirmEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder={me.data.email}
            />
            <MessageBox
              message={deleteAccount.error ? errorMessageOf(deleteAccount.error) : null}
            />
            <Button
              label="Excluir minha conta"
              variant="danger"
              disabled={!confirmEmail.trim()}
              loading={deleteAccount.isPending}
              onPress={() => deleteAccount.mutate()}
            />
          </>
        ) : (
          <Button label="Excluir conta" variant="quiet" onPress={() => setDeletionOpen(true)} />
        )}
      </View>

      <Button label="Sair da conta" variant="quiet" onPress={() => supabase.auth.signOut()} />
    </>
  );
}

function isoToBrazilianDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.three },
  card: {
    gap: spacing.four,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
    borderWidth: 1,
    borderColor: colors.linha,
  },
  section: { gap: spacing.three },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
    borderWidth: 1,
    borderColor: colors.linha,
  },
  pressed: { opacity: 0.85 },
  flexOne: { flex: 1, gap: 2 },
});
