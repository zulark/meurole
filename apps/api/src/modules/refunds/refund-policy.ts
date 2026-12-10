import type { RefundBasis, RefundQuoteDto } from '@meurole/contracts';

// CDC art. 49: compra fora do estabelecimento pode ser desfeita em 7 dias. Na prática do setor,
// o pedido precisa vir até 48 h antes do evento. Nesse caso o reembolso é integral.
const LEGAL_WITHDRAWAL_DAYS = 7;
const LEGAL_MINIMUM_HOURS_BEFORE_SESSION = 48;
const HOUR_MS = 3_600_000;

export interface RefundPolicy {
  deadlineHours: number | null;
  retentionBasisPoints: number;
  feeRefundable: boolean;
  autoApprove: boolean;
  // Pedido feito com assinatura do clube: a taxa é da plataforma e sempre volta no reembolso.
  memberOrder: boolean;
  // Prazo para membros Mais quando o evento oferece (nulo = vale o prazo normal).
  memberDeadlineHours: number | null;
}

export interface RefundableItem {
  orderItemId: string;
  unitPriceCents: number;
  feeCents: number;
}

export interface QuoteContext {
  policy: RefundPolicy;
  items: RefundableItem[];
  paidAt: Date;
  sessionStartsAt: Date;
  now: Date;
}

export function quoteRefund(context: QuoteContext): RefundQuoteDto {
  const { policy, items, paidAt, sessionStartsAt, now } = context;
  if (items.length === 0) return ineligible('nothing_to_refund');

  const hoursUntilSession = (sessionStartsAt.getTime() - now.getTime()) / HOUR_MS;
  if (hoursUntilSession <= 0) return ineligible('session_started');

  const daysSincePayment = (now.getTime() - paidAt.getTime()) / (24 * HOUR_MS);
  const withinLegalWithdrawal =
    daysSincePayment <= LEGAL_WITHDRAWAL_DAYS &&
    hoursUntilSession >= LEGAL_MINIMUM_HOURS_BEFORE_SESSION;
  if (withinLegalWithdrawal) return eligible('legal_withdrawal', true, fullAmounts(items));

  const deadlineHours = effectiveDeadlineHours(policy);
  if (deadlineHours !== null && hoursUntilSession >= deadlineHours) {
    const feeRefundable = policy.feeRefundable || policy.memberOrder;
    const amounts = items.map((item) => ({
      orderItemId: item.orderItemId,
      amountCents:
        item.unitPriceCents -
        Math.round((item.unitPriceCents * policy.retentionBasisPoints) / 10_000) +
        (feeRefundable ? item.feeCents : 0),
    }));
    return eligible('organizer_policy', policy.autoApprove, amounts);
  }
  return ineligible('refund_window_closed');
}

// O prazo de membro só amplia: vale o que deixar pedir mais perto da sessão.
function effectiveDeadlineHours(policy: RefundPolicy): number | null {
  if (policy.memberDeadlineHours === null) return policy.deadlineHours;
  if (policy.deadlineHours === null) return policy.memberDeadlineHours;
  return Math.min(policy.deadlineHours, policy.memberDeadlineHours);
}

export function fullAmounts(items: RefundableItem[]) {
  return items.map((item) => ({
    orderItemId: item.orderItemId,
    amountCents: item.unitPriceCents + item.feeCents,
  }));
}

function eligible(
  basis: RefundBasis,
  autoApprove: boolean,
  amounts: { orderItemId: string; amountCents: number }[],
): RefundQuoteDto {
  const totalCents = amounts.reduce((total, item) => total + item.amountCents, 0);
  if (totalCents <= 0) return ineligible('nothing_to_refund');
  return { eligible: true, ineligibleReason: null, basis, autoApprove, items: amounts, totalCents };
}

function ineligible(reason: string): RefundQuoteDto {
  return {
    eligible: false,
    ineligibleReason: reason,
    basis: null,
    autoApprove: false,
    items: [],
    totalCents: 0,
  };
}
