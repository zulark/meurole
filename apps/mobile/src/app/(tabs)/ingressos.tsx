import {
  colors,
  formatSessionDate,
  radii,
  spacing,
  statusLabelOf,
  ticketStatusLabels,
} from '@meurole/brand';
import type { TicketDto } from '@meurole/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { BigDate } from '@/components/big-date';
import { EmptyState } from '@/components/empty-state';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { StatusPill } from '@/components/status-pill';
import { api, errorMessageOf, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function TicketsScreen() {
  const { session } = useAuth();
  const [loadedAt] = useState(() => Date.now());
  const tickets = useQuery({
    queryKey: ['my-tickets'],
    queryFn: () => unwrap(api.GET('/v1/me/tickets')),
    enabled: session !== null,
  });

  const upcoming = (tickets.data ?? []).filter(
    (ticket) =>
      ticket.status === 'valid' &&
      new Date(ticket.session.startsAt).getTime() > loadedAt - 12 * 3_600_000,
  );
  const past = (tickets.data ?? []).filter((ticket) => !upcoming.includes(ticket));

  return (
    <Screen
      refreshing={tickets.isRefetching}
      onRefresh={session ? () => tickets.refetch() : undefined}
    >
      <AppText variant="hero">Ingressos</AppText>

      {!session ? (
        <SignInPrompt
          title="Seus ingressos ficam aqui"
          description="Entre na sua conta para ver as credenciais dos eventos comprados."
        />
      ) : null}
      {tickets.isPending && session ? <ActivityIndicator color={colors.holofote} /> : null}
      {tickets.isError ? <MessageBox message={errorMessageOf(tickets.error)} /> : null}
      {tickets.isSuccess && tickets.data.length === 0 ? (
        <EmptyState
          title="Nenhum ingresso ainda"
          description="Depois da compra, a credencial aparece aqui com o QR code de entrada."
        />
      ) : null}

      {upcoming.length > 0 ? (
        <View style={styles.group}>
          <AppText variant="label" color={colors.nevoa}>
            PRÓXIMOS
          </AppText>
          {upcoming.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} />
          ))}
        </View>
      ) : null}
      {past.length > 0 ? (
        <View style={styles.group}>
          <AppText variant="label" color={colors.nevoa}>
            ANTERIORES E CANCELADOS
          </AppText>
          {past.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

function TicketRow({ ticket }: { ticket: TicketDto }) {
  const isValid = ticket.status === 'valid';
  return (
    <Link href={`/ingresso/${ticket.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        style={({ pressed }) => [
          styles.row,
          !isValid && styles.inactive,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.dateBox}>
          <BigDate isoDate={ticket.session.startsAt} size={22} />
        </View>
        <View style={styles.rowText}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {ticket.event.title}
          </AppText>
          <AppText variant="caption" color={colors.nevoa} numberOfLines={1}>
            {ticket.ticketTypeName} · {formatSessionDate(ticket.session.startsAt)}
          </AppText>
        </View>
        {!isValid ? <StatusPill status={statusLabelOf(ticketStatusLabels, ticket.status)} /> : null}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.three },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.four,
    padding: spacing.three,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
    borderWidth: 1,
    borderColor: colors.linha,
  },
  inactive: { opacity: 0.7 },
  pressed: { opacity: 0.85 },
  dateBox: {
    width: 72,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: radii.medium,
    backgroundColor: colors.areia,
  },
  rowText: { flex: 1, gap: 2 },
});
