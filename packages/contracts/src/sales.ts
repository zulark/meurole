import { z } from 'zod';
import { cpfSchema } from './identity.js';

export const priceVariantSchema = z.enum(['full', 'half']);
export const paymentMethodSchema = z.enum(['pix', 'card']);
export const orderStatusSchema = z.enum([
  'awaiting_payment',
  'paid',
  'fulfilled',
  'expired',
  'canceled',
  'late_paid',
  'refunded',
  'partially_refunded',
]);
export const paymentStatusSchema = z.enum([
  'pending',
  'requires_action',
  'succeeded',
  'failed',
  'canceled',
]);
export const ticketStatusSchema = z.enum(['valid', 'used', 'canceled']);

export type PriceVariant = z.infer<typeof priceVariantSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type OrderStatus = z.infer<typeof orderStatusSchema>;
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const MAX_TICKETS_PER_ORDER = 20;

export const createOrderSchema = z.object({
  sessionId: z.uuid(),
  salesWindowId: z.uuid(),
  accessCode: z.string().trim().min(4).max(64).optional(),
  tickets: z
    .array(
      z.object({
        ticketTypeId: z.uuid(),
        priceVariant: priceVariantSchema.default('full'),
        holder: z.object({ name: z.string().trim().min(3).max(120), cpf: cpfSchema }).optional(),
      }),
    )
    .min(1)
    .max(MAX_TICKETS_PER_ORDER),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const createPaymentSchema = z.object({ method: paymentMethodSchema });
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const pixInstructionsSchema = z.object({
  qrCode: z.string(),
  qrImageUrl: z.string().nullable(),
  expiresAt: z.string().nullable(),
});

export const paymentSessionSchema = z.object({
  paymentId: z.uuid(),
  method: paymentMethodSchema,
  status: paymentStatusSchema,
  amountCents: z.number().int(),
  clientSecret: z.string().nullable(),
  pix: pixInstructionsSchema.nullable(),
});
export type PaymentSessionDto = z.infer<typeof paymentSessionSchema>;

export const orderItemSchema = z.object({
  id: z.uuid(),
  ticketTypeId: z.uuid(),
  ticketTypeName: z.string(),
  lotId: z.uuid(),
  lotName: z.string(),
  priceVariant: priceVariantSchema,
  unitPriceCents: z.number().int(),
  feeCents: z.number().int(),
  // Desconto do Clube Rolezeiro na taxa; feeCents já é o valor cobrado.
  feeDiscountCents: z.number().int(),
  holderName: z.string().nullable(),
});

export const orderSchema = z.object({
  id: z.uuid(),
  status: orderStatusSchema,
  event: z.object({ id: z.uuid(), title: z.string(), venueName: z.string(), city: z.string() }),
  session: z.object({ id: z.uuid(), startsAt: z.string() }),
  salesWindowId: z.uuid(),
  subtotalCents: z.number().int(),
  feesCents: z.number().int(),
  feeDiscountCents: z.number().int(),
  totalCents: z.number().int(),
  currency: z.string(),
  expiresAt: z.string(),
  paidAt: z.string().nullable(),
  createdAt: z.string(),
  items: z.array(orderItemSchema),
  payment: z
    .object({ id: z.uuid(), method: paymentMethodSchema, status: paymentStatusSchema })
    .nullable(),
});
export type OrderDto = z.infer<typeof orderSchema>;

export const ticketSchema = z.object({
  id: z.uuid(),
  status: ticketStatusSchema,
  priceVariant: priceVariantSchema,
  ticketTypeName: z.string(),
  holderName: z.string().nullable(),
  holderCpfMasked: z.string().nullable(),
  orderId: z.uuid(),
  issuedAt: z.string(),
  event: z.object({
    id: z.uuid(),
    title: z.string(),
    venueName: z.string(),
    venueAddress: z.string().nullable(),
    city: z.string(),
    state: z.string(),
  }),
  session: z.object({ id: z.uuid(), startsAt: z.string(), doorsOpenAt: z.string().nullable() }),
});
export type TicketDto = z.infer<typeof ticketSchema>;

export const ticketCodeSchema = z.object({
  code: z.string(),
  validUntil: z.string(),
});
export type TicketCodeDto = z.infer<typeof ticketCodeSchema>;

export const queueStatusSchema = z.object({
  state: z.enum(['not_required', 'waiting', 'admitted', 'not_in_queue']),
  position: z.number().int().nullable(),
  admissionToken: z.string().nullable(),
  admissionExpiresAt: z.string().nullable(),
});
export type QueueStatusDto = z.infer<typeof queueStatusSchema>;

export const checkInSchema = z.object({
  code: z.string().trim().min(10).max(200),
  // Opcional: recusa ingresso de outra sessão (portaria de um dia específico).
  sessionId: z.uuid().optional(),
});
export type CheckInInput = z.infer<typeof checkInSchema>;

export const checkInResultSchema = z.object({
  ticketId: z.uuid(),
  ticketTypeName: z.string(),
  priceVariant: priceVariantSchema,
  holderName: z.string().nullable(),
  holderCpfMasked: z.string().nullable(),
  event: z.object({ id: z.uuid(), title: z.string() }),
  session: z.object({ id: z.uuid(), startsAt: z.string() }),
  usedAt: z.string(),
});
export type CheckInResultDto = z.infer<typeof checkInResultSchema>;
