import { HttpStatus, Logger } from '@nestjs/common';
import type { PaymentStatus } from '@meurole/contracts';
import Stripe from 'stripe';
import { DomainError } from '../../platform/errors/domain-error.js';
import type {
  CreatePaymentRequest,
  CreateRefundRequest,
  PaymentProvider,
  ProviderPayment,
  ProviderPaymentEvent,
  ProviderRefund,
} from './payment-provider.js';
import { ProviderRefundRefused } from './payment-provider.js';

const PAYMENT_INTENT_EVENTS: Record<string, ProviderPaymentEvent['kind']> = {
  'payment_intent.succeeded': 'payment_succeeded',
  'payment_intent.payment_failed': 'payment_failed',
  'payment_intent.canceled': 'payment_canceled',
};
const REFUND_EVENTS = new Set(['refund.created', 'refund.updated', 'refund.failed']);

export class StripePaymentProvider implements PaymentProvider {
  readonly name = 'stripe';
  private readonly logger = new Logger(StripePaymentProvider.name);
  // A versão da API fica fixada pela versão do SDK (package.json), nunca pela conta.
  private readonly stripe: Stripe;

  constructor(
    secretKey: string,
    private readonly webhookSecret: string | undefined,
  ) {
    this.stripe = new Stripe(secretKey, { maxNetworkRetries: 2, timeout: 15_000 });
  }

  async createPayment(request: CreatePaymentRequest): Promise<ProviderPayment> {
    const common = {
      amount: request.amountCents,
      currency: request.currency,
      description: request.description,
      metadata: request.metadata,
    };
    const paymentIntent =
      request.method === 'pix'
        ? await this.stripe.paymentIntents.create(
            {
              ...common,
              allowed_payment_method_types: ['pix'],
              payment_method_data: { type: 'pix' },
              payment_method_options: {
                pix: { expires_after_seconds: request.pixExpiresAfterSeconds },
              },
              confirm: true,
            },
            { idempotencyKey: request.idempotencyKey },
          )
        : await this.stripe.paymentIntents.create(
            { ...common, allowed_payment_method_types: ['card'] },
            { idempotencyKey: request.idempotencyKey },
          );

    const pixQrCode = paymentIntent.next_action?.pix_display_qr_code;
    return {
      providerPaymentId: paymentIntent.id,
      status: toPaymentStatus(paymentIntent.status),
      clientSecret: request.method === 'card' ? paymentIntent.client_secret : null,
      pix: pixQrCode?.data
        ? {
            qrCode: pixQrCode.data,
            qrImageUrl: pixQrCode.image_url_png ?? null,
            expiresAt: pixQrCode.expires_at
              ? new Date(pixQrCode.expires_at * 1000).toISOString()
              : null,
          }
        : null,
    };
  }

  async cancelPayment(providerPaymentId: string): Promise<void> {
    try {
      await this.stripe.paymentIntents.cancel(providerPaymentId);
    } catch (error) {
      // Já cancelado ou concluído: nada a fazer, o webhook informa o estado final.
      if (error instanceof Stripe.errors.StripeInvalidRequestError) {
        this.logger.warn({ providerPaymentId, message: error.message }, 'cancelamento ignorado');
        return;
      }
      throw error;
    }
  }

  async getPaymentStatus(providerPaymentId: string): Promise<PaymentStatus> {
    const paymentIntent = await this.stripe.paymentIntents.retrieve(providerPaymentId);
    return toPaymentStatus(paymentIntent.status);
  }

  async refund(request: CreateRefundRequest): Promise<ProviderRefund> {
    try {
      const refund = await this.stripe.refunds.create(
        {
          payment_intent: request.providerPaymentId,
          amount: request.amountCents,
          metadata: request.metadata,
        },
        { idempotencyKey: request.idempotencyKey },
      );
      return toProviderRefund(refund);
    } catch (error) {
      // Chave sem permissão de reembolso, ou conta que exige aprovação humana.
      if (error instanceof Stripe.errors.StripePermissionError) {
        throw new ProviderRefundRefused(error.code ?? 'permission_denied');
      }
      if (error instanceof Stripe.errors.StripeInvalidRequestError && error.code) {
        throw new ProviderRefundRefused(error.code);
      }
      throw error;
    }
  }

  async getRefund(providerRefundId: string): Promise<ProviderRefund> {
    return toProviderRefund(await this.stripe.refunds.retrieve(providerRefundId));
  }

  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderPaymentEvent {
    if (!this.webhookSecret) {
      throw new DomainError(
        'webhook_not_configured',
        'STRIPE_WEBHOOK_SECRET não configurado.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature ?? '', this.webhookSecret);
    } catch {
      throw new DomainError('invalid_signature', 'Assinatura do webhook inválida.', 400);
    }

    const base = {
      eventId: event.id,
      providerType: event.type,
      providerPaymentId: null,
      providerRefundId: null,
      failureReason: null,
      payload: event,
    };
    const paymentIntentKind = PAYMENT_INTENT_EVENTS[event.type];
    if (paymentIntentKind) {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      return {
        ...base,
        kind: paymentIntentKind,
        providerPaymentId: paymentIntent.id,
        failureReason: paymentIntent.last_payment_error?.message ?? null,
      };
    }
    if (REFUND_EVENTS.has(event.type)) {
      const refund = toProviderRefund(event.data.object as Stripe.Refund);
      return {
        ...base,
        kind:
          refund.status === 'succeeded'
            ? 'refund_succeeded'
            : refund.status === 'failed'
              ? 'refund_failed'
              : 'ignored',
        providerRefundId: refund.providerRefundId,
        failureReason: refund.failureReason,
      };
    }
    return { ...base, kind: 'ignored' };
  }
}

function toPaymentStatus(status: Stripe.PaymentIntent.Status): PaymentStatus {
  switch (status) {
    case 'succeeded':
      return 'succeeded';
    case 'canceled':
      return 'canceled';
    case 'requires_action':
      return 'requires_action';
    default:
      return 'pending';
  }
}

function toProviderRefund(refund: Stripe.Refund): ProviderRefund {
  const status =
    refund.status === 'succeeded'
      ? 'succeeded'
      : refund.status === 'failed' || refund.status === 'canceled'
        ? 'failed'
        : 'pending';
  return {
    providerRefundId: refund.id,
    status,
    failureReason: refund.failure_reason ?? null,
  };
}

// Sem chave configurada a API sobe, mas pagamentos respondem 503.
export class UnconfiguredPaymentProvider implements PaymentProvider {
  readonly name = 'stripe';

  private unavailable(): never {
    throw new DomainError(
      'payments_unavailable',
      'Pagamentos não configurados (STRIPE_SECRET_KEY).',
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }

  createPayment(): Promise<ProviderPayment> {
    this.unavailable();
  }

  cancelPayment(): Promise<void> {
    this.unavailable();
  }

  getPaymentStatus(): Promise<PaymentStatus> {
    this.unavailable();
  }

  refund(): Promise<ProviderRefund> {
    this.unavailable();
  }

  getRefund(): Promise<ProviderRefund> {
    this.unavailable();
  }

  parseWebhook(): ProviderPaymentEvent {
    this.unavailable();
  }
}
