import { Inject, Injectable } from '@nestjs/common';
import { DB_ROLES, payments, refunds } from '@meurole/db';
import { and, eq } from 'drizzle-orm';
import { DbService } from '../../platform/db/db.service.js';
import {
  PAYMENT_PROVIDER,
  ProviderRefundRefused,
  type PaymentProvider,
  type ProviderRefund,
} from '../payments/payment-provider.js';
import { settleRefund } from './refund-settlement.js';

const SYSTEM = { role: DB_ROLES.worker };

// Consumidor do RefundApproved (e da reconciliação). A chave de idempotência por tentativa faz
// a chamada repetida devolver o mesmo reembolso do provedor, nunca um segundo.
@Injectable()
export class RefundExecutionService {
  constructor(
    private readonly db: DbService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  async execute(refundId: string): Promise<void> {
    const claimed = await this.db.transaction(SYSTEM, async (transaction) => {
      const [refund] = await transaction
        .select()
        .from(refunds)
        .where(eq(refunds.id, refundId))
        .for('update');
      if (!refund || (refund.status !== 'approved' && refund.status !== 'processing')) {
        return null;
      }
      const [payment] = await transaction
        .select({ providerPaymentId: payments.providerPaymentId })
        .from(payments)
        .where(eq(payments.id, refund.paymentId));
      if (!payment) return null;
      if (refund.status === 'approved') {
        await transaction
          .update(refunds)
          .set({ status: 'processing' })
          .where(eq(refunds.id, refundId));
      }
      return { refund, providerPaymentId: payment.providerPaymentId };
    });
    if (!claimed) return;

    const { refund, providerPaymentId } = claimed;
    let result: ProviderRefund;
    try {
      result = refund.providerRefundId
        ? await this.provider.getRefund(refund.providerRefundId)
        : await this.provider.refund({
            providerPaymentId,
            amountCents: refund.amountCents,
            metadata: { refund_id: refund.id, order_id: refund.orderId },
            idempotencyKey: `refund-${refund.id}-${refund.providerAttempt}`,
          });
    } catch (error) {
      if (!(error instanceof ProviderRefundRefused)) throw error;
      // Falha visível para o financeiro, que tenta de novo depois de resolver na conta.
      await this.db.transaction(SYSTEM, (transaction) =>
        transaction
          .update(refunds)
          .set({ status: 'failed', failureReason: error.reason })
          .where(and(eq(refunds.id, refundId), eq(refunds.status, 'processing'))),
      );
      return;
    }
    await this.db.transaction(SYSTEM, (transaction) => settleRefund(transaction, refundId, result));
  }
}
