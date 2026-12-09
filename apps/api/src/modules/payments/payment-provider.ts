import type { PaymentMethod, PaymentStatus } from '@meurole/contracts';

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface CreatePaymentRequest {
  orderId: string;
  amountCents: number;
  currency: string;
  method: PaymentMethod;
  // Pix precisa expirar antes da reserva, para não ser pago depois que o estoque voltou.
  pixExpiresAfterSeconds: number;
  description: string;
  metadata: Record<string, string>;
  idempotencyKey: string;
}

export interface PixInstructions {
  qrCode: string;
  qrImageUrl: string | null;
  expiresAt: string | null;
}

export interface ProviderPayment {
  providerPaymentId: string;
  status: PaymentStatus;
  clientSecret: string | null;
  pix: PixInstructions | null;
}

export type ProviderPaymentEventKind =
  'payment_succeeded' | 'payment_failed' | 'payment_canceled' | 'ignored';

// Evento normalizado: o domínio nunca vê objetos do Stripe.
export interface ProviderPaymentEvent {
  eventId: string;
  kind: ProviderPaymentEventKind;
  providerType: string;
  providerPaymentId: string | null;
  failureReason: string | null;
  payload: unknown;
}

export interface PaymentProvider {
  readonly name: string;
  createPayment(request: CreatePaymentRequest): Promise<ProviderPayment>;
  cancelPayment(providerPaymentId: string): Promise<void>;
  parseWebhook(rawBody: Buffer, signature: string | undefined): ProviderPaymentEvent;
}
