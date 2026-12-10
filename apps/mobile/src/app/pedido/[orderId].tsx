import {
  colors,
  formatCents,
  formatCountdown,
  formatSessionDate,
  orderStatusLabels,
  radii,
  refundBasisLabels,
  refundStatusLabels,
  spacing,
  statusLabelOf,
} from '@meurole/brand';
import type { PaymentSessionDto } from '@meurole/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MessageBox } from '@/components/message-box';
import { Screen } from '@/components/screen';
import { StatusPill } from '@/components/status-pill';
import { TextField } from '@/components/text-field';
import { api, errorMessageOf, newIdempotencyKey, unwrap } from '@/lib/api';
import { cardPaymentsAvailable, payWithCard } from '@/lib/payments-provider';
import { useSecondsUntil } from '@/lib/use-countdown';

const SETTLED_STATUSES = [
  'fulfilled',
  'expired',
  'canceled',
  'refunded',
  'partially_refunded',
  'late_paid',
];
const REFUNDABLE_STATUSES = ['paid', 'fulfilled', 'partially_refunded'];

export default function OrderScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const queryClient = useQueryClient();
  const [paymentSession, setPaymentSession] = useState<PaymentSessionDto | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const order = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => unwrap(api.GET('/v1/orders/{orderId}', { params: { path: { orderId } } })),
    // Enquanto o pagamento não confirma (webhook do Stripe), o pedido é consultado de novo.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && SETTLED_STATUSES.includes(status) ? false : 3_000;
    },
  });
  const secondsToExpire = useSecondsUntil(
    order.data?.status === 'awaiting_payment' ? order.data.expiresAt : null,
  );

  const startPayment = useMutation({
    mutationFn: async (method: 'pix' | 'card') => {
      const session = await unwrap(
        api.POST('/v1/orders/{orderId}/payments', {
          params: { path: { orderId }, header: { 'Idempotency-Key': newIdempotencyKey() } },
          body: { method },
        }),
      );
      setPaymentSession(session);
      if (method === 'card' && session.clientSecret) {
        const result = await payWithCard(session.clientSecret);
        if (typeof result === 'object') throw new Error(result.error);
        if (result === 'paid') setNotice('Pagamento enviado. Aguardando a confirmação do banco.');
      }
      return session;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
  });

  const cancelOrder = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/orders/{orderId}/cancel', { params: { path: { orderId } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['order', orderId] }),
  });

  const isRefundable = order.data ? REFUNDABLE_STATUSES.includes(order.data.status) : false;
  const refundQuote = useQuery({
    queryKey: ['refund-quote', orderId],
    queryFn: () =>
      unwrap(api.GET('/v1/orders/{orderId}/refund-quote', { params: { path: { orderId } } })),
    enabled: isRefundable,
  });
  const myRefunds = useQuery({
    queryKey: ['my-refunds'],
    queryFn: () => unwrap(api.GET('/v1/me/refunds')),
    enabled: isRefundable || order.data?.status === 'refunded',
  });
  const [refundReason, setRefundReason] = useState('');
  const requestRefund = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/orders/{orderId}/refunds', {
          params: { path: { orderId }, header: { 'Idempotency-Key': newIdempotencyKey() } },
          body: refundReason.trim() ? { reason: refundReason.trim() } : {},
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['refund-quote', orderId] });
      queryClient.invalidateQueries({ queryKey: ['my-refunds'] });
      queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['my-tickets'] });
    },
  });

  if (order.isPending) {
    return (
      <Screen edges={['bottom']}>
        <ActivityIndicator color={colors.holofote} />
      </Screen>
    );
  }
  if (order.isError || !order.data) {
    return (
      <Screen edges={['bottom']}>
        <MessageBox message={errorMessageOf(order.error)} />
      </Screen>
    );
  }

  const orderData = order.data;
  const orderRefunds = (myRefunds.data ?? []).filter((refund) => refund.orderId === orderId);
  const isAwaitingPayment = orderData.status === 'awaiting_payment';
  const pix = paymentSession?.method === 'pix' ? paymentSession.pix : null;

  return (
    <Screen edges={['bottom']} refreshing={order.isRefetching} onRefresh={() => order.refetch()}>
      <View style={styles.header}>
        <StatusPill status={statusLabelOf(orderStatusLabels, orderData.status)} />
        <AppText variant="title">{orderData.event.title}</AppText>
        <AppText color={colors.nevoa}>
          {orderData.event.venueName} · {formatSessionDate(orderData.session.startsAt)}
        </AppText>
      </View>

      {isAwaitingPayment && secondsToExpire !== null ? (
        <View style={styles.timerCard}>
          <AppText variant="title">{formatCountdown(secondsToExpire)}</AppText>
          <AppText variant="caption" color={colors.grafiteSuave}>
            para concluir o pagamento. Seus ingressos estão reservados até lá.
          </AppText>
        </View>
      ) : null}

      {orderData.status === 'fulfilled' ? (
        <View style={styles.successCard}>
          <AppText variant="heading" color={colors.camarim}>
            Acesso liberado.
          </AppText>
          <AppText color={colors.cortinaClara}>Sua credencial está pronta.</AppText>
          <Button label="Ver ingressos" onPress={() => router.navigate('/ingressos')} />
        </View>
      ) : null}
      {orderData.status === 'paid' ? (
        <MessageBox
          tone="positive"
          message="Pagamento confirmado. Estamos emitindo seus ingressos."
        />
      ) : null}
      {orderData.status === 'late_paid' ? (
        <MessageBox
          tone="neutral"
          message="O pagamento chegou depois do prazo da reserva. O valor será devolvido automaticamente."
        />
      ) : null}

      <View style={styles.receipt}>
        {orderData.items.map((item) => (
          <View key={item.id} style={styles.receiptRow}>
            <View style={styles.flexOne}>
              <AppText variant="label">
                {item.ticketTypeName}
                {item.priceVariant === 'half' ? ' · meia' : ''}
              </AppText>
              <AppText variant="caption" color={colors.nevoa}>
                {item.lotName}
                {item.holderName ? ` · ${item.holderName}` : ''}
              </AppText>
            </View>
            <AppText variant="mono">{formatCents(item.unitPriceCents)}</AppText>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.receiptRow}>
          <AppText color={colors.nevoa}>Taxa de serviço</AppText>
          <AppText variant="mono">{formatCents(orderData.feesCents)}</AppText>
        </View>
        <View style={styles.receiptRow}>
          <AppText variant="bodyStrong">Total</AppText>
          <AppText variant="heading">{formatCents(orderData.totalCents)}</AppText>
        </View>
      </View>

      {isAwaitingPayment ? (
        <View style={styles.section}>
          <AppText variant="heading">Pagamento</AppText>
          {pix ? (
            <View style={styles.pixCard}>
              {pix.qrImageUrl ? (
                <Image
                  source={{ uri: pix.qrImageUrl }}
                  style={styles.pixImage}
                  contentFit="contain"
                  accessibilityLabel="QR code do Pix"
                />
              ) : null}
              <AppText variant="caption" color={colors.nevoa} style={styles.centered}>
                Abra o app do seu banco e escaneie o código, ou use o Pix copia e cola.
              </AppText>
              <Button
                label="Copiar código Pix"
                variant="secondary"
                onPress={async () => {
                  await Clipboard.setStringAsync(pix.qrCode);
                  setNotice('Código Pix copiado.');
                }}
              />
            </View>
          ) : (
            <>
              <Button
                label="Pagar com Pix"
                loading={startPayment.isPending && startPayment.variables === 'pix'}
                onPress={() => startPayment.mutate('pix')}
              />
              {cardPaymentsAvailable ? (
                <Button
                  label="Pagar com cartão"
                  variant="secondary"
                  loading={startPayment.isPending && startPayment.variables === 'card'}
                  onPress={() => startPayment.mutate('card')}
                />
              ) : null}
            </>
          )}
          <MessageBox tone="positive" message={notice} />
          <MessageBox message={startPayment.error ? errorMessageOf(startPayment.error) : null} />
          <Button
            label="Cancelar pedido"
            variant="quiet"
            loading={cancelOrder.isPending}
            onPress={() => cancelOrder.mutate()}
          />
          <MessageBox message={cancelOrder.error ? errorMessageOf(cancelOrder.error) : null} />
        </View>
      ) : null}

      {orderRefunds.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="heading">Reembolsos</AppText>
          {orderRefunds.map((refund) => (
            <View key={refund.id} style={styles.refundRow}>
              <View style={styles.flexOne}>
                <AppText variant="bodyStrong">{formatCents(refund.amountCents)}</AppText>
                <AppText variant="caption" color={colors.nevoa}>
                  {refundBasisLabels[refund.basis] ?? refund.basis}
                </AppText>
                {refund.rejectionReason ? (
                  <AppText variant="caption" color={colors.alerta}>
                    {refund.rejectionReason}
                  </AppText>
                ) : null}
              </View>
              <StatusPill status={statusLabelOf(refundStatusLabels, refund.status)} />
            </View>
          ))}
        </View>
      ) : null}

      {isRefundable && refundQuote.data ? (
        <View style={styles.section}>
          <AppText variant="heading">Cancelar e pedir reembolso</AppText>
          {refundQuote.data.eligible ? (
            <>
              <AppText color={colors.grafiteSuave}>
                Você recebe {formatCents(refundQuote.data.totalCents)} de volta
                {refundQuote.data.basis
                  ? ` (${refundBasisLabels[refundQuote.data.basis]?.toLowerCase()})`
                  : ''}
                .
                {refundQuote.data.autoApprove
                  ? ' A aprovação é imediata.'
                  : ' O organizador analisa o pedido.'}{' '}
                Os ingressos são cancelados.
              </AppText>
              <TextField
                label="Motivo (opcional)"
                value={refundReason}
                onChangeText={setRefundReason}
                maxLength={500}
              />
              <Button
                label="Solicitar reembolso"
                variant="danger"
                loading={requestRefund.isPending}
                onPress={() => requestRefund.mutate()}
              />
              <MessageBox
                message={requestRefund.error ? errorMessageOf(requestRefund.error) : null}
              />
            </>
          ) : (
            <AppText color={colors.nevoa}>
              {refundQuote.data.ineligibleReason ?? 'Este pedido não pode ser reembolsado.'}
            </AppText>
          )}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.two },
  timerCard: {
    gap: 2,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.areia,
  },
  successCard: {
    gap: spacing.three,
    padding: spacing.five,
    borderRadius: radii.large,
    backgroundColor: colors.cortina,
  },
  receipt: {
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
    borderWidth: 1,
    borderColor: colors.linha,
  },
  receiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.three,
  },
  divider: { height: 1, backgroundColor: colors.linha },
  flexOne: { flex: 1, gap: 2 },
  section: { gap: spacing.three },
  pixCard: {
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
    alignItems: 'stretch',
  },
  pixImage: { width: 220, height: 220, alignSelf: 'center' },
  centered: { textAlign: 'center' },
  refundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.three,
    padding: spacing.four,
    borderRadius: radii.large,
    backgroundColor: colors.cracha,
  },
});
