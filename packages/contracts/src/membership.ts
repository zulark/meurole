import { z } from 'zod';

export const membershipPlanCodeSchema = z.enum(['rolezeiro', 'rolezeiro_mais']);
export const membershipBillingIntervalSchema = z.enum(['month', 'year']);
export const membershipStatusSchema = z.enum([
  'incomplete',
  'active',
  'past_due',
  'canceled',
  'expired',
]);
export type MembershipPlanCode = z.infer<typeof membershipPlanCodeSchema>;
export type MembershipBillingInterval = z.infer<typeof membershipBillingIntervalSchema>;
export type MembershipStatus = z.infer<typeof membershipStatusSchema>;

export const membershipPlanSchema = z.object({
  id: z.uuid(),
  code: membershipPlanCodeSchema,
  name: z.string(),
  billingInterval: membershipBillingIntervalSchema,
  priceCents: z.number().int(),
  feeDiscountBasisPoints: z.number().int(),
  feeDiscountMonthlyTickets: z.number().int(),
  feeDiscountOverflowBasisPoints: z.number().int(),
  membersWindowTicketLimit: z.number().int(),
  extendedRefund: z.boolean(),
});
export type MembershipPlanDto = z.infer<typeof membershipPlanSchema>;

export const membershipPlanListSchema = z.object({ plans: z.array(membershipPlanSchema) });
export type MembershipPlanListDto = z.infer<typeof membershipPlanListSchema>;

export const myMembershipSchema = z.object({
  id: z.uuid(),
  plan: membershipPlanSchema,
  status: membershipStatusSchema,
  // Vigente = ativa ou em nova tentativa de cobrança, dentro do período pago.
  current: z.boolean(),
  currentPeriodEnd: z.string().nullable(),
  cancelAtPeriodEnd: z.boolean(),
  // Até quando o cancelamento devolve o valor integral (direito de arrependimento).
  withdrawalDeadline: z.string().nullable(),
  feeDiscount: z.object({
    month: z.string(),
    ticketsUsed: z.number().int(),
    monthlyTickets: z.number().int(),
  }),
});
export type MyMembershipDto = z.infer<typeof myMembershipSchema>;

// Sem assinatura, membership vem nulo.
export const myMembershipResponseSchema = z.object({ membership: myMembershipSchema.nullable() });
export type MyMembershipResponseDto = z.infer<typeof myMembershipResponseSchema>;

export const membershipCheckoutSchema = z.object({ planId: z.uuid() });
export type MembershipCheckoutInput = z.infer<typeof membershipCheckoutSchema>;

export const membershipCheckoutResponseSchema = z.object({ url: z.url() });
export type MembershipCheckoutResponseDto = z.infer<typeof membershipCheckoutResponseSchema>;

export const membershipPortalResponseSchema = z.object({ url: z.url() });
export type MembershipPortalResponseDto = z.infer<typeof membershipPortalResponseSchema>;
