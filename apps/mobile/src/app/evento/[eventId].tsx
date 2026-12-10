import {
  availabilityLabels,
  colors,
  formatCents,
  formatSessionDate,
  radii,
  spacing,
  statusLabelOf,
} from '@meurole/brand';
import type { PublicEventDetailDto, QueueStatusDto } from '@meurole/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { BigDate } from '@/components/big-date';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { QuantityStepper } from '@/components/quantity-stepper';
import { Screen } from '@/components/screen';
import { StatusPill } from '@/components/status-pill';
import { TextField } from '@/components/text-field';
import { ApiRequestError, api, errorMessageOf, unwrap } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  continueCheckoutFromQueue,
  readQueueStatus,
  startCheckout,
  type CheckoutOutcome,
  type OrderBody,
} from '@/lib/checkout';

type PublicSession = PublicEventDetailDto['sessions'][number];
type Quantities = Record<string, { full: number; half: number }>;

function openWindowsOf(session: PublicSession, now: Date) {
  return session.salesWindows.filter(
    (salesWindow) => new Date(salesWindow.startsAt) <= now && new Date(salesWindow.endsAt) > now,
  );
}

export default function EventScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { session: authSession } = useAuth();
  const event = useQuery({
    queryKey: ['catalog-event', eventId],
    queryFn: () =>
      unwrap(
        api.GET('/v1/catalog/events/{eventReference}', {
          params: { path: { eventReference: eventId } },
        }),
      ),
  });

  const sessions = useMemo(
    () => (event.data?.sessions ?? []).filter((session) => session.status === 'scheduled'),
    [event.data],
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const selectedSession =
    sessions.find((session) => session.id === selectedSessionId) ?? sessions[0];
  const [quantities, setQuantities] = useState<Quantities>({});
  const [holders, setHolders] = useState<Record<number, { name: string; cpf: string }>>({});
  const [accessCode, setAccessCode] = useState('');
  const [queueStatus, setQueueStatus] = useState<QueueStatusDto | null>(null);

  const now = new Date();
  const openWindows = selectedSession ? openWindowsOf(selectedSession, now) : [];
  const selectedLines = (selectedSession?.ticketTypes ?? []).flatMap((ticketType) => {
    const quantity = quantities[ticketType.id] ?? { full: 0, half: 0 };
    return [
      ...Array.from({ length: quantity.full }, () => ({
        ticketType,
        priceVariant: 'full' as const,
      })),
      ...Array.from({ length: quantity.half }, () => ({
        ticketType,
        priceVariant: 'half' as const,
      })),
    ];
  });
  const selectedTypeIds = [...new Set(selectedLines.map((line) => line.ticketType.id))];
  const chosenWindow =
    openWindows
      .filter((salesWindow) =>
        selectedTypeIds.every((typeId) => salesWindow.ticketTypeIds.includes(typeId)),
      )
      .sort((first, second) =>
        first.kind === 'public' ? -1 : second.kind === 'public' ? 1 : 0,
      )[0] ?? null;
  const subtotalCents = selectedLines.reduce((total, line) => {
    const lot = line.ticketType.currentLot;
    if (!lot) return total;
    return (
      total +
      (line.priceVariant === 'half' ? (lot.halfPriceCents ?? lot.priceCents) : lot.priceCents)
    );
  }, 0);
  const requiresHolders = event.data?.requiresNominalTickets ?? false;

  function orderBody(): OrderBody | null {
    if (!selectedSession || !chosenWindow) return null;
    return {
      sessionId: selectedSession.id,
      salesWindowId: chosenWindow.id,
      ...(chosenWindow.kind === 'code' ? { accessCode: accessCode.trim() } : {}),
      tickets: selectedLines.map((line, index) => ({
        ticketTypeId: line.ticketType.id,
        priceVariant: line.priceVariant,
        ...(requiresHolders ? { holder: holders[index] ?? { name: '', cpf: '' } } : {}),
      })),
    };
  }

  function handleOutcome(outcome: CheckoutOutcome) {
    if (outcome.kind === 'queue') {
      setQueueStatus(outcome.status);
      return;
    }
    setQueueStatus(null);
    setQuantities({});
    router.push(`/pedido/${outcome.order.id}`);
  }

  const checkout = useMutation({
    mutationFn: (body: OrderBody) => startCheckout(body),
    onSuccess: handleOutcome,
  });

  const queuePolling = useQuery({
    queryKey: ['queue', selectedSession?.id],
    queryFn: () => readQueueStatus(selectedSession!.id),
    enabled: queueStatus?.state === 'waiting' && Boolean(selectedSession),
    refetchInterval: 3_000,
  });

  const continueFromQueue = useMutation({
    mutationFn: ({ body, status }: { body: OrderBody; status: QueueStatusDto }) =>
      continueCheckoutFromQueue(body, status),
    onSuccess: handleOutcome,
  });

  const polledStatus = queuePolling.data;
  useEffect(() => {
    if (!polledStatus || polledStatus.state === 'waiting' || continueFromQueue.isPending) return;
    const body = orderBody();
    if (body) continueFromQueue.mutate({ body, status: polledStatus });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polledStatus]);

  function submit() {
    if (!authSession) {
      router.push('/entrar');
      return;
    }
    const body = orderBody();
    if (body) checkout.mutate(body);
  }

  if (event.isPending) {
    return (
      <Screen edges={[]}>
        <ActivityIndicator color={colors.holofote} />
      </Screen>
    );
  }
  if (event.isError || !event.data) {
    return (
      <Screen edges={[]}>
        <MessageBox message={errorMessageOf(event.error)} />
      </Screen>
    );
  }

  const eventData = event.data;
  const checkoutError = checkout.error ?? continueFromQueue.error;
  const needsProfile =
    checkoutError instanceof ApiRequestError && checkoutError.code === 'profile_incomplete';
  const currentPosition = polledStatus?.position ?? queueStatus?.position ?? null;

  return (
    <Screen
      edges={['bottom']}
      footer={
        <>
          {queueStatus ? (
            <View style={styles.queueCard}>
              <AppText variant="label" color={colors.holofoteEscuro}>
                Você está na fila
              </AppText>
              <AppText variant="title">
                {currentPosition !== null ? `${currentPosition}º` : '…'}
              </AppText>
              <AppText variant="caption" color={colors.grafiteSuave}>
                Não feche esta tela. Quando chegar sua vez, o pedido é criado automaticamente.
              </AppText>
            </View>
          ) : null}
          <View style={styles.totalRow}>
            <AppText variant="label" color={colors.nevoa}>
              {selectedLines.length > 0
                ? `${selectedLines.length} ingresso(s) · taxa no próximo passo`
                : 'Escolha seus ingressos'}
            </AppText>
            <AppText variant="heading">{formatCents(subtotalCents)}</AppText>
          </View>
          <Button
            label={authSession ? 'Garantir ingresso' : 'Entrar para comprar'}
            disabled={
              authSession
                ? selectedLines.length === 0 || !chosenWindow || Boolean(queueStatus)
                : false
            }
            loading={checkout.isPending || continueFromQueue.isPending}
            onPress={submit}
          />
        </>
      }
    >
      <View style={styles.cover}>
        <View style={styles.spotlight} />
        {eventData.category ? (
          <AppText variant="mono" color={colors.holofote}>
            {eventData.category.toUpperCase()}
          </AppText>
        ) : null}
        <AppText variant="hero" color={colors.camarim}>
          {eventData.title}
        </AppText>
        <AppText variant="label" color={colors.areia}>
          {eventData.organizationName}
        </AppText>
      </View>

      <View style={styles.infoBlock}>
        <AppText variant="bodyStrong">{eventData.venueName}</AppText>
        <AppText color={colors.nevoa}>
          {[eventData.venueAddress, `${eventData.city}/${eventData.state}`]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
        {eventData.minimumAge ? (
          <AppText variant="caption" color={colors.nevoa}>
            Classificação: {eventData.minimumAge} anos
          </AppText>
        ) : null}
      </View>

      {sessions.length > 1 ? (
        <View style={styles.sessionRow}>
          {sessions.map((session) => {
            const isSelected = session.id === selectedSession?.id;
            return (
              <Pressable
                key={session.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  setSelectedSessionId(session.id);
                  setQuantities({});
                }}
                style={[styles.sessionChip, isSelected && styles.sessionChipSelected]}
              >
                <BigDate
                  isoDate={session.startsAt}
                  size={20}
                  color={isSelected ? colors.camarim : colors.grafite}
                />
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {selectedSession ? (
        <View style={styles.section}>
          <View style={styles.sessionHeader}>
            <BigDate isoDate={selectedSession.startsAt} size={32} />
            <View style={styles.flexOne}>
              <AppText variant="bodyStrong">
                {formatSessionDate(selectedSession.startsAt, eventData.timezone)}
              </AppText>
              {selectedSession.doorsOpenAt ? (
                <AppText variant="caption" color={colors.nevoa}>
                  Portões: {formatSessionDate(selectedSession.doorsOpenAt, eventData.timezone)}
                </AppText>
              ) : null}
            </View>
          </View>

          {openWindows.length === 0 ? (
            <MessageBox tone="neutral" message="As vendas desta sessão não estão abertas agora." />
          ) : null}

          {selectedSession.ticketTypes.map((ticketType) => {
            const lot = ticketType.currentLot;
            const quantity = quantities[ticketType.id] ?? { full: 0, half: 0 };
            const isOnSale =
              lot !== null &&
              (ticketType.availability === 'available' || ticketType.availability === 'low') &&
              openWindows.some((salesWindow) => salesWindow.ticketTypeIds.includes(ticketType.id));
            const remainingForOrder = ticketType.maxPerOrder - quantity.full - quantity.half;
            const update = (variant: 'full' | 'half', value: number) =>
              setQuantities((current) => ({
                ...current,
                [ticketType.id]: { ...quantity, [variant]: value },
              }));

            return (
              <View key={ticketType.id} style={styles.ticketCard}>
                <View style={styles.ticketHeader}>
                  <View style={styles.flexOne}>
                    <AppText variant="heading">{ticketType.name}</AppText>
                    {lot ? (
                      <AppText variant="caption" color={colors.nevoa}>
                        {lot.name}
                      </AppText>
                    ) : null}
                  </View>
                  <StatusPill status={statusLabelOf(availabilityLabels, ticketType.availability)} />
                </View>
                {ticketType.description ? (
                  <AppText color={colors.grafiteSuave}>{ticketType.description}</AppText>
                ) : null}
                {lot && isOnSale ? (
                  <>
                    <View style={styles.variantRow}>
                      <View>
                        <AppText variant="label">Inteira</AppText>
                        <AppText variant="mono" color={colors.nevoa}>
                          {formatCents(lot.priceCents)}
                        </AppText>
                      </View>
                      <QuantityStepper
                        label={`${ticketType.name} inteira`}
                        value={quantity.full}
                        max={quantity.full + Math.max(0, remainingForOrder)}
                        onChange={(value) => update('full', value)}
                      />
                    </View>
                    {ticketType.halfPriceEnabled && lot.halfPriceCents !== null ? (
                      <View style={styles.variantRow}>
                        <View>
                          <AppText variant="label">Meia-entrada</AppText>
                          <AppText variant="mono" color={colors.nevoa}>
                            {formatCents(lot.halfPriceCents)}
                          </AppText>
                        </View>
                        <QuantityStepper
                          label={`${ticketType.name} meia`}
                          value={quantity.half}
                          max={quantity.half + Math.max(0, remainingForOrder)}
                          onChange={(value) => update('half', value)}
                        />
                      </View>
                    ) : null}
                  </>
                ) : null}
              </View>
            );
          })}

          {chosenWindow?.kind === 'code' ? (
            <TextField
              label="Código de acesso"
              hint={`Pré-venda: ${chosenWindow.name}`}
              value={accessCode}
              onChangeText={setAccessCode}
              autoCapitalize="characters"
            />
          ) : null}

          {requiresHolders && selectedLines.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="heading">Titulares</AppText>
              <AppText color={colors.nevoa}>Este evento exige nome e CPF em cada ingresso.</AppText>
              {selectedLines.map((line, index) => (
                <View key={`${line.ticketType.id}-${index}`} style={styles.holderCard}>
                  <AppText variant="label">
                    Ingresso {index + 1} · {line.ticketType.name}
                    {line.priceVariant === 'half' ? ' (meia)' : ''}
                  </AppText>
                  <TextField
                    label="Nome completo"
                    value={holders[index]?.name ?? ''}
                    onChangeText={(name) =>
                      setHolders((current) => ({
                        ...current,
                        [index]: { name, cpf: current[index]?.cpf ?? '' },
                      }))
                    }
                  />
                  <TextField
                    label="CPF"
                    keyboardType="number-pad"
                    value={holders[index]?.cpf ?? ''}
                    onChangeText={(cpf) =>
                      setHolders((current) => ({
                        ...current,
                        [index]: { name: current[index]?.name ?? '', cpf },
                      }))
                    }
                  />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <MessageBox tone="neutral" message="Este evento não tem sessões futuras." />
      )}

      {eventData.description ? (
        <View style={styles.section}>
          <AppText variant="heading">Sobre</AppText>
          <AppText color={colors.grafiteSuave}>{eventData.description}</AppText>
        </View>
      ) : null}

      <MessageBox message={checkoutError ? errorMessageOf(checkoutError) : null} />
      {needsProfile ? (
        <Button
          label="Completar perfil"
          variant="secondary"
          onPress={() => router.push('/conta')}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cover: {
    marginHorizontal: -spacing.five,
    marginTop: -spacing.five,
    minHeight: 220,
    backgroundColor: colors.cortina,
    padding: spacing.five,
    justifyContent: 'flex-end',
    gap: spacing.two,
    overflow: 'hidden',
  },
  spotlight: {
    position: 'absolute',
    top: 0,
    right: 40,
    width: 96,
    height: 260,
    backgroundColor: colors.holofote,
    opacity: 0.35,
    transform: [{ skewX: '-12deg' }],
  },
  infoBlock: { gap: 2 },
  section: { gap: spacing.four },
  sessionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.two },
  sessionChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.medium,
    backgroundColor: colors.areia,
    minHeight: 44,
    justifyContent: 'center',
  },
  sessionChipSelected: { backgroundColor: colors.grafite },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.four },
  flexOne: { flex: 1, gap: 2 },
  ticketCard: {
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    borderWidth: 1,
    borderColor: colors.linha,
    backgroundColor: colors.cracha,
  },
  ticketHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.three },
  variantRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  holderCard: {
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
  },
  queueCard: {
    gap: 4,
    padding: spacing.four,
    borderRadius: radii.medium,
    backgroundColor: colors.holofoteClaro,
  },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
