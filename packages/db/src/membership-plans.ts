import { sql } from 'drizzle-orm';
import type { Database } from './client.js';
import { newId } from './ids.js';
import { membershipPlans } from './schema/index.js';

type PlanCode = 'rolezeiro' | 'rolezeiro_mais';
type BillingInterval = 'month' | 'year';

// Preço real de cada plano no Stripe: STRIPE_PRICE_ROLEZEIRO_MONTH, STRIPE_PRICE_ROLEZEIRO_YEAR,
// STRIPE_PRICE_ROLEZEIRO_MAIS_MONTH e STRIPE_PRICE_ROLEZEIRO_MAIS_YEAR. Sem a variável, fica um
// marcador (price_rolezeiro_month…) que basta para desenvolvimento e testes, mas não para cobrar.
export function membershipPriceEnvName(code: PlanCode, interval: BillingInterval): string {
  return `STRIPE_PRICE_${code.toUpperCase()}_${interval.toUpperCase()}`;
}

export function membershipPlanDefinitions(
  source: Record<string, string | undefined> = process.env,
): (typeof membershipPlans.$inferInsert)[] {
  const tiers = [
    {
      code: 'rolezeiro' as const,
      name: 'Rolezeiro',
      prices: { month: 1_290, year: 12_900 },
      feeDiscountBasisPoints: 5_000,
      feeDiscountMonthlyTickets: 6,
      feeDiscountOverflowBasisPoints: 0,
      membersWindowTicketLimit: 2,
      extendedRefund: false,
    },
    {
      code: 'rolezeiro_mais' as const,
      name: 'Rolezeiro Mais',
      prices: { month: 2_490, year: 24_900 },
      feeDiscountBasisPoints: 10_000,
      feeDiscountMonthlyTickets: 8,
      feeDiscountOverflowBasisPoints: 5_000,
      membersWindowTicketLimit: 4,
      extendedRefund: true,
    },
  ];
  const intervals: BillingInterval[] = ['month', 'year'];
  return tiers.flatMap(({ prices, ...tier }) =>
    intervals.map((billingInterval) => ({
      ...tier,
      id: newId(),
      billingInterval,
      priceCents: prices[billingInterval],
      providerPriceId:
        source[membershipPriceEnvName(tier.code, billingInterval)]?.trim() ||
        `price_${tier.code}_${billingInterval}`,
      active: true,
    })),
  );
}

// Idempotente: atualiza preço, vantagens e price id dos planos que já existem.
export async function upsertMembershipPlans(
  db: Database,
  source: Record<string, string | undefined> = process.env,
): Promise<number> {
  const definitions = membershipPlanDefinitions(source);
  await db
    .insert(membershipPlans)
    .values(definitions)
    .onConflictDoUpdate({
      target: [membershipPlans.code, membershipPlans.billingInterval],
      set: {
        name: sql`excluded.name`,
        priceCents: sql`excluded.price_cents`,
        providerPriceId: sql`excluded.provider_price_id`,
        feeDiscountBasisPoints: sql`excluded.fee_discount_basis_points`,
        feeDiscountMonthlyTickets: sql`excluded.fee_discount_monthly_tickets`,
        feeDiscountOverflowBasisPoints: sql`excluded.fee_discount_overflow_basis_points`,
        membersWindowTicketLimit: sql`excluded.members_window_ticket_limit`,
        extendedRefund: sql`excluded.extended_refund`,
        active: sql`excluded.active`,
        updatedAt: new Date(),
      },
    });
  return definitions.length;
}
