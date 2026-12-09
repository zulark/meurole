import { Inject, Injectable, Logger } from '@nestjs/common';
import type { PaymentMethod, PaymentSessionDto } from '@meurole/contracts';
import { newId, orders, payments } from '@meurole/db';
import { and, eq, inArray } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { conflict, notFound, unprocessable } from '../../platform/errors/domain-error.js';
import { isUniqueViolation } from '../../platform/errors/postgres-errors.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payments/payment-provider.js';

// Margem para o Pix vencer antes da reserva: um Pix pago depois da expiração vira reembolso.
const PIX_SAFETY_MARGIN_SECONDS = 60;
const MINIMUM_SECONDS_TO_PAY = 120;
const ACTIVE_STATUSES = ['pending', 'requires_action'] as const;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly db: DbService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  // As chamadas ao provedor ficam fora das transações para não segurar lock durante a rede.
  async create(
    user: AuthUser,
    orderId: string,
    method: PaymentMethod,
    idempotencyKey: string,
  ): Promise<PaymentSessionDto> {
    const { order, activePayment } = await this.db.transaction(
      userContext(user),
      async (transaction) => {
        const [orderRow] = await transaction
          .select()
          .from(orders)
          .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));
        if (!orderRow) throw notFound('order_not_found', 'Pedido não encontrado.');
        const [active] = await transaction
          .select()
          .from(payments)
          .where(
            and(eq(payments.orderId, orderId), inArray(payments.status, [...ACTIVE_STATUSES])),
          );
        return { order: orderRow, activePayment: active };
      },
    );

    if (order.status !== 'awaiting_payment') {
      throw unprocessable('order_not_payable', 'Este pedido não está aguardando pagamento.');
    }
    const secondsLeft = Math.floor((order.expiresAt.getTime() - Date.now()) / 1000);
    if (secondsLeft < MINIMUM_SECONDS_TO_PAY) {
      throw unprocessable('reservation_expiring', 'A reserva está expirando. Faça um novo pedido.');
    }

    // Trocar de método (ou tentar de novo) cancela a tentativa anterior: um pagamento ativo por pedido.
    if (activePayment) {
      await this.provider.cancelPayment(activePayment.providerPaymentId);
      await this.db.transaction(userContext(user), (transaction) =>
        transaction
          .update(payments)
          .set({ status: 'canceled' })
          .where(
            and(eq(payments.id, activePayment.id), inArray(payments.status, [...ACTIVE_STATUSES])),
          ),
      );
    }

    const providerPayment = await this.provider.createPayment({
      orderId,
      amountCents: order.totalCents,
      currency: order.currency,
      method,
      pixExpiresAfterSeconds: secondsLeft - PIX_SAFETY_MARGIN_SECONDS,
      description: `MeuRolê pedido ${orderId}`,
      metadata: {
        order_id: orderId,
        organization_id: order.organizationId,
        session_id: order.sessionId,
      },
      idempotencyKey: `${idempotencyKey}:payment:${method}`,
    });

    const paymentId = newId();
    try {
      await this.db.transaction(userContext(user), (transaction) =>
        transaction.insert(payments).values({
          id: paymentId,
          orderId,
          organizationId: order.organizationId,
          userId: user.id,
          provider: this.provider.name,
          providerPaymentId: providerPayment.providerPaymentId,
          method,
          amountCents: order.totalCents,
          status: providerPayment.status,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error, 'payments_one_active_per_order')) {
        await this.provider
          .cancelPayment(providerPayment.providerPaymentId)
          .catch((cancelError) =>
            this.logger.error({ error: cancelError }, 'falha ao cancelar pagamento duplicado'),
          );
        throw conflict(
          'payment_in_progress',
          'Já existe um pagamento em andamento para este pedido.',
        );
      }
      throw error;
    }

    return {
      paymentId,
      method,
      status: providerPayment.status,
      amountCents: order.totalCents,
      clientSecret: providerPayment.clientSecret,
      pix: providerPayment.pix,
    };
  }
}
