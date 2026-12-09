import { Inject, Injectable, Logger } from '@nestjs/common';
import { DB_ROLES, payments, refunds } from '@meurole/db';
import { and, asc, gte, inArray, lte } from 'drizzle-orm';
import { DbService } from '../../platform/db/db.service.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payments/payment-provider.js';
import { PaymentEventsService } from '../sales/payment-events.service.js';
import { RefundExecutionService } from './refund-execution.service.js';

const SYSTEM = { role: DB_ROLES.worker };
const MINUTE_MS = 60_000;
const STALE_REFUND_MS = 2 * MINUTE_MS;
const STALE_PAYMENT_MS = 15 * MINUTE_MS;
const PAYMENT_LOOKBACK_MS = 7 * 24 * 60 * MINUTE_MS;
const BATCH_SIZE = 50;

export interface ReconciliationResult {
  refundsChecked: number;
  paymentsChecked: number;
}

// Rede de segurança para webhooks perdidos: consulta o provedor sobre o que ficou parado e
// aplica o resultado pelos mesmos caminhos do webhook.
@Injectable()
export class PaymentReconciliationService {
  private readonly logger = new Logger(PaymentReconciliationService.name);

  constructor(
    private readonly db: DbService,
    private readonly paymentEvents: PaymentEventsService,
    private readonly refundExecution: RefundExecutionService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  async reconcile(now = new Date()): Promise<ReconciliationResult> {
    const { staleRefunds, stalePayments } = await this.db.transaction(
      SYSTEM,
      async (transaction) => ({
        staleRefunds: await transaction
          .select({ id: refunds.id })
          .from(refunds)
          .where(
            and(
              inArray(refunds.status, ['approved', 'processing']),
              lte(refunds.updatedAt, new Date(now.getTime() - STALE_REFUND_MS)),
            ),
          )
          .orderBy(asc(refunds.updatedAt))
          .limit(BATCH_SIZE),
        stalePayments: await transaction
          .select({ id: payments.id, providerPaymentId: payments.providerPaymentId })
          .from(payments)
          .where(
            and(
              inArray(payments.status, ['pending', 'requires_action']),
              lte(payments.createdAt, new Date(now.getTime() - STALE_PAYMENT_MS)),
              gte(payments.createdAt, new Date(now.getTime() - PAYMENT_LOOKBACK_MS)),
            ),
          )
          .orderBy(asc(payments.createdAt))
          .limit(BATCH_SIZE),
      }),
    );

    for (const refund of staleRefunds) {
      try {
        await this.refundExecution.execute(refund.id);
      } catch (error) {
        this.logger.warn({ refundId: refund.id, error }, 'reembolso segue pendente');
      }
    }

    for (const payment of stalePayments) {
      try {
        const status = await this.provider.getPaymentStatus(payment.providerPaymentId);
        if (status !== 'succeeded' && status !== 'canceled') continue;
        await this.paymentEvents.process({
          eventId: `reconciliation:${payment.id}:${status}`,
          kind: status === 'succeeded' ? 'payment_succeeded' : 'payment_canceled',
          providerType: 'reconciliation',
          providerPaymentId: payment.providerPaymentId,
          providerRefundId: null,
          failureReason: null,
          payload: { source: 'reconciliation', paymentId: payment.id, status },
        });
        this.logger.warn({ paymentId: payment.id, status }, 'pagamento reconciliado');
      } catch (error) {
        this.logger.warn({ paymentId: payment.id, error }, 'não foi possível reconciliar');
      }
    }
    return { refundsChecked: staleRefunds.length, paymentsChecked: stalePayments.length };
  }
}
