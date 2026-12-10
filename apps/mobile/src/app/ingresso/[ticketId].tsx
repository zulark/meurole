import { colors, formatSessionDate, radii, spacing } from '@meurole/brand';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Credential } from '@/components/credential';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { api, errorMessageOf, unwrap } from '@/lib/api';
import { useSecondsUntil } from '@/lib/use-countdown';

export default function TicketScreen() {
  const { ticketId } = useLocalSearchParams<{ ticketId: string }>();
  const ticket = useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: () => unwrap(api.GET('/v1/me/tickets/{ticketId}', { params: { path: { ticketId } } })),
  });
  const isValid = ticket.data?.status === 'valid';

  // O código vale por poucos segundos: print não entra.
  const code = useQuery({
    queryKey: ['ticket-code', ticketId],
    queryFn: () =>
      unwrap(api.GET('/v1/me/tickets/{ticketId}/code', { params: { path: { ticketId } } })),
    enabled: isValid,
    staleTime: 0,
    gcTime: 0,
  });
  const secondsUntilRefresh = useSecondsUntil(code.data?.validUntil);
  const { refetch: refetchCode, isFetching: isFetchingCode } = code;
  useEffect(() => {
    if (secondsUntilRefresh === 0 && !isFetchingCode) refetchCode();
  }, [secondsUntilRefresh, isFetchingCode, refetchCode]);

  if (ticket.isPending) {
    return (
      <Screen edges={['bottom']}>
        <ActivityIndicator color={colors.holofote} />
      </Screen>
    );
  }
  if (ticket.isError || !ticket.data) {
    return (
      <Screen edges={['bottom']}>
        <MessageBox message={errorMessageOf(ticket.error)} />
      </Screen>
    );
  }

  const ticketData = ticket.data;
  return (
    <Screen edges={['bottom']}>
      <Credential
        ticket={ticketData}
        code={code.data?.code ?? null}
        secondsUntilRefresh={secondsUntilRefresh}
      />
      {isValid ? (
        <AppText variant="caption" color={colors.nevoa} style={styles.centered}>
          Mostre na entrada com o brilho da tela no máximo.
        </AppText>
      ) : null}
      <MessageBox message={code.isError ? errorMessageOf(code.error) : null} />

      <View style={styles.details}>
        {ticketData.session.doorsOpenAt ? (
          <DetailRow label="Portões" value={formatSessionDate(ticketData.session.doorsOpenAt)} />
        ) : null}
        <DetailRow label="Início" value={formatSessionDate(ticketData.session.startsAt)} />
        <DetailRow
          label="Local"
          value={[
            ticketData.event.venueName,
            ticketData.event.venueAddress,
            `${ticketData.event.city}/${ticketData.event.state}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        />
        {ticketData.holderCpfMasked ? (
          <DetailRow label="CPF do titular" value={ticketData.holderCpfMasked} />
        ) : null}
      </View>

      <Button
        label="Ver pedido"
        variant="quiet"
        onPress={() => router.push(`/pedido/${ticketData.orderId}`)}
      />
    </Screen>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <AppText variant="caption" color={colors.nevoa}>
        {label}
      </AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  details: {
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
  },
  detailRow: { gap: 2 },
});
