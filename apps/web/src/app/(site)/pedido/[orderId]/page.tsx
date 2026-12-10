import {
  formatCents,
  formatDateTime,
  formatSessionDate,
  orderStatusLabels,
  refundStatusLabels,
  statusLabelOf,
} from '@meurole/brand';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { buttonClasses } from '@/components/button-classes';
import { StatusBadge } from '@/components/status-badge';
import { getApi, request, requestOrNull } from '@/lib/api';
import { getWebEnv } from '@/lib/env';
import { OrderPolling, PaymentPanel, ReservationTimer } from './payment-panel';
import { RefundPanel } from './refund-panel';

export const metadata: Metadata = { title: 'Pedido' };

const SETTLED_STATUSES = [
  'fulfilled',
  'expired',
  'canceled',
  'refunded',
  'partially_refunded',
  'late_paid',
];
const REFUNDABLE_STATUSES = ['paid', 'fulfilled', 'partially_refunded'];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderPage({ params }: PageProps<'/pedido/[orderId]'>) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-cracha bg-areia" />}>
        <OrderDetail params={params} />
      </Suspense>
    </main>
  );
}

async function OrderDetail({ params }: Pick<PageProps<'/pedido/[orderId]'>, 'params'>) {
  const { orderId } = await params;
  if (!UUID_PATTERN.test(orderId)) notFound();
  const api = await getApi();
  const order = await requestOrNull(
    api.GET('/v1/orders/{orderId}', { params: { path: { orderId } } }),
  );
  if (!order) notFound();

  const isRefundable = REFUNDABLE_STATUSES.includes(order.status);
  const [quote, refunds] = await Promise.all([
    isRefundable
      ? request(api.GET('/v1/orders/{orderId}/refund-quote', { params: { path: { orderId } } }))
      : Promise.resolve(null),
    request(api.GET('/v1/me/refunds')).then((all) =>
      all.filter((refund) => refund.orderId === orderId),
    ),
  ]);
  const isAwaitingPayment = order.status === 'awaiting_payment';
  const hasRefundInProgress = refunds.some((refund) =>
    ['requested', 'approved', 'processing'].includes(refund.status),
  );

  return (
    <>
      <OrderPolling active={!SETTLED_STATUSES.includes(order.status)} />
      <header className="flex flex-col gap-2">
        <StatusBadge status={statusLabelOf(orderStatusLabels, order.status)} />
        <h1 className="font-display text-3xl leading-none font-extrabold tracking-apertado break-words sm:text-4xl">
          {order.event.title}
        </h1>
        <p className="text-nevoa">
          {order.event.venueName} · {formatSessionDate(order.session.startsAt)}
        </p>
        <Link
          href={`/evento/${order.event.id}`}
          className="-my-1 self-start py-1 text-sm font-semibold text-holofote-escuro hover:underline"
        >
          Ver página do evento
        </Link>
      </header>

      {isAwaitingPayment ? <ReservationTimer expiresAt={order.expiresAt} /> : null}

      {order.status === 'fulfilled' || order.status === 'partially_refunded' ? (
        <div className="flex flex-col items-start gap-3 rounded-cracha bg-cortina p-6 text-papel">
          <span className="font-display text-2xl font-extrabold tracking-apertado">
            Acesso liberado.
          </span>
          <span className="text-papel/75">Seus ingressos estão prontos.</span>
          <Link href="/ingressos" className={buttonClasses('primary')}>
            Ver ingressos
          </Link>
        </div>
      ) : null}
      {order.status === 'paid' ? (
        <p className="rounded-2xl bg-cortina-clara p-4 text-confirmado" role="status">
          Pagamento confirmado. Estamos emitindo seus ingressos.
        </p>
      ) : null}
      {order.status === 'late_paid' ? (
        <p className="rounded-2xl bg-areia p-4" role="status">
          O pagamento chegou depois do prazo da reserva. O valor será devolvido automaticamente.
        </p>
      ) : null}
      {order.status === 'expired' ? (
        <p className="rounded-2xl bg-areia p-4" role="status">
          O prazo para pagar acabou e os ingressos voltaram para a venda.{' '}
          <Link href={`/evento/${order.event.id}`} className="font-semibold underline">
            Tentar de novo
          </Link>
        </p>
      ) : null}

      <section
        className="flex flex-col gap-3 rounded-cracha border border-linha bg-cracha p-5"
        aria-label="Resumo"
      >
        {order.items.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-4">
            <div className="min-w-0 break-words">
              <span className="font-semibold">
                {item.ticketTypeName}
                {item.priceVariant === 'half' ? ' · meia' : ''}
              </span>
              <span className="block text-sm text-nevoa">
                {item.lotName}
                {item.holderName ? ` · ${item.holderName}` : ''}
              </span>
            </div>
            <span className="shrink-0 font-mono">{formatCents(item.unitPriceCents)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t border-linha pt-3 text-sm text-nevoa">
          <span>Taxa de serviço</span>
          {/* feesCents já vem com o desconto; aqui a taxa aparece cheia e o desconto logo abaixo. */}
          <span className="font-mono">{formatCents(order.feesCents + order.feeDiscountCents)}</span>
        </div>
        {order.feeDiscountCents > 0 ? (
          <div className="flex justify-between text-sm font-semibold text-holofote-escuro">
            <span>Desconto Rolezeiro</span>
            <span className="font-mono">− {formatCents(order.feeDiscountCents)}</span>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Total</span>
          <span className="font-display text-2xl font-extrabold tracking-apertado">
            {formatCents(order.totalCents)}
          </span>
        </div>
      </section>

      {isAwaitingPayment ? (
        <PaymentPanel orderId={order.id} stripePublishableKey={getWebEnv().stripePublishableKey} />
      ) : null}

      {refunds.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="reembolsos">
          <h2 id="reembolsos" className="font-display text-2xl font-extrabold tracking-apertado">
            Reembolsos
          </h2>
          {refunds.map((refund) => (
            <div
              key={refund.id}
              className="flex items-center justify-between gap-4 rounded-2xl bg-areia p-4"
            >
              <div className="min-w-0 break-words">
                <span className="font-mono font-semibold">{formatCents(refund.amountCents)}</span>
                <span className="block text-sm text-nevoa">
                  Pedido em {formatDateTime(refund.createdAt)}
                  {refund.rejectionReason ? ` · ${refund.rejectionReason}` : ''}
                </span>
              </div>
              <StatusBadge status={statusLabelOf(refundStatusLabels, refund.status)} />
            </div>
          ))}
        </section>
      ) : null}

      {quote && !hasRefundInProgress ? (
        <section className="flex flex-col gap-3" aria-labelledby="cancelar">
          <h2 id="cancelar" className="font-display text-2xl font-extrabold tracking-apertado">
            Cancelar compra
          </h2>
          <RefundPanel orderId={order.id} quote={quote} />
        </section>
      ) : null}
    </>
  );
}
