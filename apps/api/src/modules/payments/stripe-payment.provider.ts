import { HttpStatus, Logger } from '@nestjs/common';
import type { PaymentStatus } from '@meurole/contracts';
import Stripe from 'stripe';
import { DomainError } from '../../platform/errors/domain-error.js';
import type {
  CreatePaymentRequest,
  PaymentProvider,
  ProviderPayment,
  ProviderPaymentEvent,
} from './payment-provider.js';

const HANDLED_EVENTS: Record<string, ProviderPaymentEvent['kind']> = {
  'payment_intent.succeeded': 'payment_succeeded',
  'payment_intent.payment_failed': 'payment_failed',
  'payment_intent.canceled': 'payment_canceled',
};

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

    const kind = HANDLED_EVENTS[event.type] ?? 'ignored';
    const paymentIntent =
      kind === 'ignored' ? undefined : (event.data.object as Stripe.PaymentIntent);
    return {
      eventId: event.id,
      kind,
      providerType: event.type,
      providerPaymentId: paymentIntent?.id ?? null,
      failureReason: paymentIntent?.last_payment_error?.message ?? null,
      payload: event,
    };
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

  parseWebhook(): ProviderPaymentEvent {
    this.unavailable();
  }
}
