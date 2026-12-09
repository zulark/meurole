import { Inject, Injectable, Logger } from '@nestjs/common';
import { DB_ROLES, orders, payments } from '@meurole/db';
import { and, asc, eq, inArray, lte } from 'drizzle-orm';
import { DbService } from '../../platform/db/db.service.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payments/payment-provider.js';
import { releaseReservation } from './reservations.js';
import { StockGate } from './stock-gate.js';

const SYSTEM = { role: DB_ROLES.worker };

@Injectable()
export class OrderExpirationService {
  private readonly logger = new Logger(OrderExpirationService.name);

  constructor(
    private readonly db: DbService,
    private readonly stockGate: StockGate,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  // SKIP LOCKED: vários workers podem rodar ao mesmo tempo sem pegar o mesmo pedido.
  async expireDue(batchSize = 200, now = new Date()): Promise<number> {
    const releasedByLot = new Map<string, number>();
    const expiredCount = await this.db.transaction(SYSTEM, async (transaction) => {
      const dueOrders = await transaction
        .select()
        .from(orders)
        .where(and(eq(orders.status, 'awaiting_payment'), lte(orders.expiresAt, now)))
        .orderBy(asc(orders.expiresAt))
        .limit(batchSize)
        .for('update', { skipLocked: true });

      for (const order of dueOrders) {
        await transaction
          .update(orders)
          .set({ status: 'expired', closedAt: now })
          .where(eq(orders.id, order.id));
        const released = await releaseReservation(transaction, order);
        for (const [lotId, quantity] of released) {
          releasedByLot.set(lotId, (releasedByLot.get(lotId) ?? 0) + quantity);
        }
        await recordDomainEvent(transaction, {
          type: 'OrderExpired',
          aggregate: 'order',
          aggregateId: order.id,
          payload: { orderId: order.id },
        });
      }
      return dueOrders.length;
    });

    await Promise.all(
      [...releasedByLot].map(([lotId, quantity]) => this.stockGate.giveBack(lotId, quantity)),
    );
    if (expiredCount > 0) this.logger.log({ expiredCount }, 'pedidos expirados');
    return expiredCount;
  }

  // Consumidor de OrderExpired/OrderCanceled: cancela no provedor o pagamento que ficou aberto.
  async cancelOpenPayments(orderId: string): Promise<void> {
    const openPayments = await this.db.transaction(SYSTEM, (transaction) =>
      transaction
        .select()
        .from(payments)
        .where(
          and(
            eq(payments.orderId, orderId),
            inArray(payments.status, ['pending', 'requires_action']),
          ),
        ),
    );
    for (const payment of openPayments) {
      await this.provider.cancelPayment(payment.providerPaymentId);
      await this.db.transaction(SYSTEM, (transaction) =>
        transaction
          .update(payments)
          .set({ status: 'canceled' })
          .where(
            and(
              eq(payments.id, payment.id),
              inArray(payments.status, ['pending', 'requires_action']),
            ),
          ),
      );
    }
  }
}
