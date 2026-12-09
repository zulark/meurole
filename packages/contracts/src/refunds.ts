import { z } from 'zod';

export const refundStatusSchema = z.enum([
  'requested',
  'approved',
  'processing',
  'succeeded',
  'failed',
  'rejected',
]);
export const refundOriginSchema = z.enum([
  'buyer',
  'event_canceled',
  'late_payment',
  'duplicate_payment',
]);
export const refundBasisSchema = z.enum([
  'legal_withdrawal',
  'organizer_policy',
  'event_canceled',
  'payment_issue',
]);

export type RefundStatus = z.infer<typeof refundStatusSchema>;
export type RefundBasis = z.infer<typeof refundBasisSchema>;

export const refundQuoteSchema = z.object({
  eligible: z.boolean(),
  ineligibleReason: z.string().nullable(),
  basis: refundBasisSchema.nullable(),
  autoApprove: z.boolean(),
  items: z.array(z.object({ orderItemId: z.uuid(), amountCents: z.number().int() })),
  totalCents: z.number().int(),
});
export type RefundQuoteDto = z.infer<typeof refundQuoteSchema>;

export const createRefundSchema = z.object({
  orderItemIds: z.array(z.uuid()).min(1).max(20).optional(),
  reason: z.string().trim().max(500).optional(),
});
export type CreateRefundInput = z.infer<typeof createRefundSchema>;

export const rejectRefundSchema = z.object({ reason: z.string().trim().min(3).max(500) });
export type RejectRefundInput = z.infer<typeof rejectRefundSchema>;

export const refundSchema = z.object({
  id: z.uuid(),
  orderId: z.uuid(),
  status: refundStatusSchema,
  origin: refundOriginSchema,
  basis: refundBasisSchema,
  amountCents: z.number().int(),
  reason: z.string().nullable(),
  failureReason: z.string().nullable(),
  rejectionReason: z.string().nullable(),
  items: z.array(z.object({ orderItemId: z.uuid(), amountCents: z.number().int() })),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
  processedAt: z.string().nullable(),
});
export type RefundDto = z.infer<typeof refundSchema>;

export const refundsQuerySchema = z.object({
  status: refundStatusSchema.optional(),
});
