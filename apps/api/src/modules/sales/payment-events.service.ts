import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  events,
  lots,
  orderItems,
  orders,
  paymentEvents,
  payments,
  quotaCounters,
  refunds,
} from '@meurole/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DB_ROLES } from '@meurole/db';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import {
  PAYMENT_PROVIDER,
  type PaymentProvider,
  type ProviderPaymentEvent,
} from '../payments/payment-provider.js';
import {
  ALL_SUBJECTS,
  halfPriceCountOf,
  memberQuotaUsageOf,
  QUOTA_SCOPES,
  quantityByLot,
  type OrderItemRow,
  type OrderRow,
  type QuotaUsage,
} from './reservations.js';
import { settleRefund } from '../refunds/refund-settlement.js';
import { releaseReservation } from './reservations.js';
import { StockGate } from './stock-gate.js';

export type PaymentEventOutcome = 'processed' | 'duplicate' | 'ignored';

const SYSTEM = { role: DB_ROLES.worker };

class LateStockUnavailable extends Error {}

class PaymentNotYetRecorded extends Error {
  constructor(providerPaymentId: string) {
    super(`pagamento ${providerPaymentId} ainda não registrado; o provedor reenviará o webhook`);
  }
}

// Webhook: deduplica pelo id do evento e aplica a transição de estado com o evento de domínio
// na mesma transação. Nada de trabalho pesado aqui; o resto vai pelo outbox.
@Injectable()
export class PaymentEventsService {
  private readonly logger = new Logger(PaymentEventsService.name);

  constructor(
    private readonly db: DbService,
    private readonly stockGate: StockGate,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  async handleWebhook(
    rawBody: Buffer,
    signature: string | undefined,
  ): Promise<PaymentEventOutcome> {
    return this.process(this.provider.parseWebhook(rawBody, signature));
  }

  async process(event: ProviderPaymentEvent): Promise<PaymentEventOutcome> {
    const lotsToResync: string[] = [];
    const outcome = await this.db.transaction(SYSTEM, async (transaction) => {
      const inserted = await transaction
        .insert(paymentEvents)
        .values({
          id: event.eventId,
          provider: this.provider.name,
          type: event.providerType,
          payload: event.payload,
        })
        .onConflictDoNothing()
        .returning({ id: paymentEvents.id });
      if (inserted.length === 0) return 'duplicate' as const;

      const result = await this.apply(transaction, event, lotsToResync);
      await transaction
        .update(paymentEvents)
        .set({ processedAt: new Date() })
        .where(eq(paymentEvents.id, event.eventId));
      return result;
    });
    await this.stockGate.forget(lotsToResync);
    return outcome;
  }

  private async apply(
    transaction: DbTransaction,
    event: ProviderPaymentEvent,
    lotsToResync: string[],
  ): Promise<PaymentEventOutcome> {
    if (event.kind === 'ignored') return 'ignored';
    if (event.kind === 'refund_succeeded' || event.kind === 'refund_failed') {
      return this.applyRefundEvent(transaction, event);
    }
    if (!event.providerPaymentId) return 'ignored';

    const [payment] = await transaction
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.provider, this.provider.name),
          eq(payments.providerPaymentId, event.providerPaymentId),
        ),
      )
      .for('update');
    if (!payment) {
      // Sucesso de um pagamento que ainda não gravamos: erro faz o provedor reenviar depois.
      if (event.kind === 'payment_succeeded')
        throw new PaymentNotYetRecorded(event.providerPaymentId);
      return 'ignored';
    }

    if (event.kind === 'payment_failed') {
      await transaction
        .update(payments)
        .set({ status: 'failed', failureReason: event.failureReason })
        .where(
          and(
            eq(payments.id, payment.id),
            inArray(payments.status, ['pending', 'requires_action']),
          ),
        );
      return 'processed';
    }
    if (event.kind === 'payment_canceled') {
      await transaction
        .update(payments)
        .set({ status: 'canceled' })
        .where(
          and(
            eq(payments.id, payment.id),
            inArray(payments.status, ['pending', 'requires_action', 'failed']),
          ),
        );
      return 'processed';
    }

    // O mesmo sucesso pode chegar duas vezes com ids diferentes (webhook e reconciliação).
    if (payment.status === 'succeeded') return 'ignored';
    await transaction
      .update(payments)
      .set({ status: 'succeeded', failureReason: null })
      .where(eq(payments.id, payment.id));

    const [order] = await transaction
      .select()
      .from(orders)
      .where(eq(orders.id, payment.orderId))
      .for('update');
    if (!order) return 'ignored';
    const items = await transaction
      .select({
        lotId: orderItems.lotId,
        priceVariant: orderItems.priceVariant,
        feeDiscountKind: orderItems.feeDiscountKind,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    const [orderEvent] = await transaction
      .select({ status: events.status })
      .from(events)
      .where(eq(events.id, order.eventId));
    const stillUnpaid = ['awaiting_payment', 'expired', 'canceled'].includes(order.status);
    if (orderEvent?.status === 'canceled' && stillUnpaid) {
      // Evento cancelado: o dinheiro volta, mesmo que ainda houvesse estoque.
      if (order.status === 'awaiting_payment') {
        lotsToResync.push(...(await releaseReservation(transaction, order)).keys());
      }
      await this.markLatePaidForRefund(transaction, order.id, payment.id, 'event_canceled');
      return 'processed';
    }

    if (order.status === 'awaiting_payment') {
      for (const [lotId, quantity] of quantityByLot(items)) {
        await transaction
          .update(lots)
          .set({ held: sql`${lots.held} - ${quantity}`, sold: sql`${lots.sold} + ${quantity}` })
          .where(eq(lots.id, lotId));
      }
      await this.markPaid(transaction, order.id, payment.id);
      return 'processed';
    }

    if (order.status === 'expired' || order.status === 'canceled') {
      await this.handleLatePayment(transaction, order, items, payment.id, lotsToResync);
      return 'processed';
    }

    // Pedido já pago por outro pagamento (ex.: pagou Pix e cartão): o segundo é devolvido.
    this.logger.warn(
      { orderId: order.id, paymentId: payment.id },
      'pagamento duplicado para o pedido',
    );
    await recordDomainEvent(transaction, {
      type: 'OrderNeedsRefund',
      aggregate: 'payment',
      aggregateId: payment.id,
      payload: { orderId: order.id, paymentId: payment.id, reason: 'duplicate_payment' },
    });
    return 'processed';
  }

  // Pagamento chegou depois da expiração: se o estoque ainda existe, o pedido é honrado;
  // senão fica late_paid e segue para reembolso automático.
  private async handleLatePayment(
    transaction: DbTransaction,
    order: OrderRow,
    items: Pick<OrderItemRow, 'lotId' | 'priceVariant' | 'feeDiscountKind'>[],
    paymentId: string,
    lotsToResync: string[],
  ): Promise<void> {
    const quantities = quantityByLot(items);
    try {
      await transaction.transaction(async (savepoint) => {
        for (const [lotId, quantity] of quantities) {
          const updated = await savepoint
            .update(lots)
            .set({ sold: sql`${lots.sold} + ${quantity}` })
            .where(
              and(
                eq(lots.id, lotId),
                sql`${lots.held} + ${lots.sold} + ${quantity} <= ${lots.quantity}`,
              ),
            )
            .returning({ id: lots.id });
          if (updated.length === 0) throw new LateStockUnavailable();
        }
      });
    } catch (error) {
      if (!(error instanceof LateStockUnavailable)) throw error;
      await this.markLatePaidForRefund(
        transaction,
        order.id,
        paymentId,
        'late_payment_stock_unavailable',
      );
      return;
    }

    lotsToResync.push(...quantities.keys());
    // As cotas foram devolvidas na expiração; a compra aconteceu, então voltam a contar.
    await this.addQuotaUsage(
      transaction,
      QUOTA_SCOPES.eventCpf,
      order.eventId,
      order.buyerCpfHash,
      items.length,
    );
    await this.addQuotaUsage(
      transaction,
      QUOTA_SCOPES.windowUser,
      order.salesWindowId,
      order.userId,
      items.length,
    );
    const halfPriceCount = halfPriceCountOf(items);
    if (halfPriceCount > 0) {
      await this.addQuotaUsage(
        transaction,
        QUOTA_SCOPES.sessionHalf,
        order.sessionId,
        ALL_SUBJECTS,
        halfPriceCount,
      );
    }
    // O desconto do clube já foi cobrado com o pedido, então o teto e o aniversário voltam a contar,
    // mesmo que isso passe do teto: o valor pago não muda.
    for (const usage of memberQuotaUsageOf(order, items)) {
      await this.addQuotaUsage(
        transaction,
        usage.scope,
        usage.scopeId,
        usage.subject,
        usage.amount,
      );
    }
    await transaction.update(orders).set({ closedAt: null }).where(eq(orders.id, order.id));
    await this.markPaid(transaction, order.id, paymentId);
  }

  private async applyRefundEvent(
    transaction: DbTransaction,
    event: ProviderPaymentEvent,
  ): Promise<PaymentEventOutcome> {
    if (!event.providerRefundId) return 'ignored';
    const [refund] = await transaction
      .select({ id: refunds.id })
      .from(refunds)
      .where(eq(refunds.providerRefundId, event.providerRefundId));
    if (!refund) {
      // Reembolso feito fora da plataforma, ou a resposta do provedor ainda não foi gravada:
      // a reconciliação consulta os reembolsos em andamento.
      this.logger.warn({ providerRefundId: event.providerRefundId }, 'reembolso desconhecido');
      return 'ignored';
    }
    await settleRefund(transaction, refund.id, {
      providerRefundId: event.providerRefundId,
      status: event.kind === 'refund_succeeded' ? 'succeeded' : 'failed',
      failureReason: event.failureReason,
    });
    return 'processed';
  }

  private async markLatePaidForRefund(
    transaction: DbTransaction,
    orderId: string,
    paymentId: string,
    reason: string,
  ): Promise<void> {
    await transaction.update(orders).set({ status: 'late_paid' }).where(eq(orders.id, orderId));
    await recordDomainEvent(transaction, {
      type: 'OrderNeedsRefund',
      aggregate: 'order',
      aggregateId: orderId,
      payload: { orderId, paymentId, reason },
    });
  }

  private async markPaid(
    transaction: DbTransaction,
    orderId: string,
    paymentId: string,
  ): Promise<void> {
    await transaction
      .update(orders)
      .set({ status: 'paid', paidAt: new Date(), paidPaymentId: paymentId })
      .where(eq(orders.id, orderId));
    await recordDomainEvent(transaction, {
      type: 'OrderPaid',
      aggregate: 'order',
      aggregateId: orderId,
      payload: { orderId },
    });
  }

  private async addQuotaUsage(
    transaction: DbTransaction,
    scope: QuotaUsage['scope'],
    scopeId: string,
    subject: string,
    amount: number,
  ): Promise<void> {
    await transaction
      .insert(quotaCounters)
      .values({ scope, scopeId, subject, used: amount })
      .onConflictDoUpdate({
        target: [quotaCounters.scope, quotaCounters.scopeId, quotaCounters.subject],
        set: { used: sql`${quotaCounters.used} + ${amount}` },
      });
  }
}
