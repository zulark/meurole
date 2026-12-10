import {
  colors,
  formatCents,
  formatSessionDate,
  orderStatusLabels,
  radii,
  spacing,
  statusLabelOf,
} from '@meurole/brand';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { StatusPill } from '@/components/status-pill';
import { TextField } from '@/components/text-field';
import { api, errorMessageOf, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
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
  const [cpf, setCpf] = useState('');
  const fullName = editedFullName ?? me.data?.profile?.fullName ?? '';

  const saveProfile = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/profile', {
          body: { fullName: fullName.trim(), ...(cpf.trim() ? { cpf: cpf.trim() } : {}) },
        }),
      ),
    onSuccess: () => {
      setCpf('');
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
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
          onChangeText={setCpf}
          keyboardType="number-pad"
          placeholder={profile?.cpfMasked ?? '000.000.000-00'}
          hint={
            profile?.cpfMasked
              ? `Cadastrado: ${profile.cpfMasked}. Preencha só para trocar.`
              : undefined
          }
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

      <Button label="Sair da conta" variant="quiet" onPress={() => supabase.auth.signOut()} />
    </>
  );
}

const styles = StyleSheet.create({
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
