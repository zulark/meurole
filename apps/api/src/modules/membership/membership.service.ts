import { Inject, Injectable } from '@nestjs/common';
import type {
  MembershipPlanDto,
  MembershipPlanListDto,
  MyMembershipResponseDto,
} from '@meurole/contracts';
import { DB_ROLES, membershipPlans, memberships, users } from '@meurole/db';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { conflict, notFound, unprocessable } from '../../platform/errors/domain-error.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import { IdentityService } from '../identity/identity.service.js';
import { BILLING_PROVIDER, type BillingProvider } from '../payments/billing-provider.js';
import { membershipEvent } from './membership-events.service.js';
import { findCurrentMembership, MembershipLookup, membershipMonthOf } from './membership-lookup.js';

const SYSTEM = { role: DB_ROLES.worker };
// Assinatura que ainda segura a conta e o CPF (índices únicos parciais).
const OPEN_STATUSES = ['incomplete', 'active', 'past_due'] as const;
// O Stripe repete a mesma sessão de checkout para a mesma chave; a janela evita reaproveitar
// uma sessão antiga depois que a pessoa desistiu ou cancelou.
const CHECKOUT_IDEMPOTENCY_WINDOW_MS = 10 * 60_000;

type PlanRow = typeof membershipPlans.$inferSelect;

export function toMembershipPlanDto(plan: PlanRow): MembershipPlanDto {
  return {
    id: plan.id,
    code: plan.code as MembershipPlanDto['code'],
    name: plan.name,
    billingInterval: plan.billingInterval,
    priceCents: plan.priceCents,
    feeDiscountBasisPoints: plan.feeDiscountBasisPoints,
    feeDiscountMonthlyTickets: plan.feeDiscountMonthlyTickets,
    feeDiscountOverflowBasisPoints: plan.feeDiscountOverflowBasisPoints,
    membersWindowTicketLimit: plan.membersWindowTicketLimit,
    extendedRefund: plan.extendedRefund,
  };
}

@Injectable()
export class MembershipService {
  constructor(
    private readonly db: DbService,
    private readonly identity: IdentityService,
    private readonly lookup: MembershipLookup,
    @Inject(BILLING_PROVIDER) private readonly provider: BillingProvider,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async listPlans(): Promise<MembershipPlanListDto> {
    const plans = await this.db.transaction({}, (transaction) =>
      transaction
        .select()
        .from(membershipPlans)
        .where(eq(membershipPlans.active, true))
        .orderBy(asc(membershipPlans.priceCents)),
    );
    return { plans: plans.map(toMembershipPlanDto) };
  }

  getMine(user: AuthUser): Promise<MyMembershipResponseDto> {
    return this.db.transaction(userContext(user), (transaction) =>
      this.loadMine(transaction, user.id),
    );
  }

  async createCheckout(user: AuthUser, planId: string): Promise<{ url: string }> {
    const prepared = await this.db.transaction(userContext(user), async (transaction) => {
      await this.identity.ensureUser(transaction, user);
      await this.identity.assertLegalAcceptance(transaction, user.id);
      const [account] = await transaction.select().from(users).where(eq(users.id, user.id));
      if (!account?.fullName || !account.cpfHash)
        throw unprocessable(
          'profile_incomplete',
          'Complete o perfil com nome e CPF antes de assinar o clube.',
        );
      const [plan] = await transaction
        .select()
        .from(membershipPlans)
        .where(and(eq(membershipPlans.id, planId), eq(membershipPlans.active, true)));
      if (!plan) throw notFound('membership_plan_not_found', 'Plano não encontrado.');
      const [open] = await transaction
        .select({ id: memberships.id })
        .from(memberships)
        .where(and(eq(memberships.userId, user.id), inArray(memberships.status, OPEN_STATUSES)))
        .limit(1);
      if (open)
        throw conflict(
          'membership_already_active',
          'Você já tem uma assinatura do clube. Para trocar de plano, use o portal da assinatura.',
        );
      return { account, plan };
    });

    // Outra conta com o mesmo CPF: a pessoa não enxerga assinaturas alheias, então a checagem
    // roda com o papel do sistema.
    const cpfInUse = await this.db.transaction(SYSTEM, async (transaction) => {
      const [other] = await transaction
        .select({ id: memberships.id })
        .from(memberships)
        .where(
          and(
            eq(memberships.cpfHash, prepared.account.cpfHash!),
            inArray(memberships.status, OPEN_STATUSES),
          ),
        )
        .limit(1);
      return Boolean(other);
    });
    if (cpfInUse)
      throw conflict(
        'membership_cpf_in_use',
        'Já existe uma assinatura do clube para este CPF em outra conta.',
      );

    const window = Math.floor(Date.now() / CHECKOUT_IDEMPOTENCY_WINDOW_MS);
    const checkout = await this.provider.createCheckout({
      userId: user.id,
      customerId: prepared.account.providerCustomerId,
      email: prepared.account.email,
      priceId: prepared.plan.providerPriceId,
      successUrl: `${this.env.WEB_URL}/clube/obrigado`,
      cancelUrl: `${this.env.WEB_URL}/clube?cancelado=1`,
      idempotencyKey: `membership-checkout:${user.id}:${prepared.plan.id}:${window}`,
    });
    if (checkout.customerId !== prepared.account.providerCustomerId) {
      await this.db.transaction(userContext(user), (transaction) =>
        transaction
          .update(users)
          .set({ providerCustomerId: checkout.customerId })
          .where(eq(users.id, user.id)),
      );
    }
    return { url: checkout.url };
  }

  async createPortal(user: AuthUser): Promise<{ url: string }> {
    const customerId = await this.db.transaction(userContext(user), async (transaction) => {
      const [account] = await transaction
        .select({ providerCustomerId: users.providerCustomerId })
        .from(users)
        .where(eq(users.id, user.id));
      return account?.providerCustomerId ?? null;
    });
    if (!customerId)
      throw notFound('membership_not_found', 'Você ainda não tem assinatura do clube.');
    return this.provider.createPortalSession(customerId, `${this.env.WEB_URL}/conta`);
  }

  // Arrependimento (CDC, art. 49): dentro dos 7 dias da primeira assinatura, cancela na hora e
  // devolve o valor integral. Depois disso o cancelamento é pelo portal, no fim do período.
  async withdraw(user: AuthUser): Promise<MyMembershipResponseDto> {
    const membership = await this.db.transaction(userContext(user), async (transaction) => {
      const [open] = await transaction
        .select()
        .from(memberships)
        .where(and(eq(memberships.userId, user.id), inArray(memberships.status, OPEN_STATUSES)))
        .limit(1);
      return open ?? null;
    });
    if (!membership)
      throw notFound('membership_not_found', 'Você não tem assinatura do clube em andamento.');
    if (!membership.withdrawalDeadline || membership.withdrawalDeadline <= new Date())
      throw unprocessable(
        'withdrawal_period_over',
        'O prazo de arrependimento de 7 dias acabou. Cancele pelo portal da assinatura: ela continua até o fim do período pago e não renova.',
      );

    // Devolve antes de cancelar: se o cancelamento falhar, repetir não devolve duas vezes.
    await this.provider.refundLatestPayment(
      membership.providerSubscriptionId,
      `membership-withdrawal:${membership.id}`,
    );
    await this.provider.cancelImmediately(membership.providerSubscriptionId);

    // Espelha na hora; o webhook customer.subscription.deleted confirma depois sem novo efeito.
    await this.db.transaction(SYSTEM, async (transaction) => {
      const now = new Date();
      const [updated] = await transaction
        .update(memberships)
        .set({ status: 'canceled', canceledAt: now, endedAt: now, cancelAtPeriodEnd: false })
        .where(and(eq(memberships.id, membership.id), inArray(memberships.status, OPEN_STATUSES)))
        .returning({ id: memberships.id });
      if (updated)
        await recordDomainEvent(transaction, membershipEvent('MembershipCanceled', updated.id));
    });
    await this.lookup.forget([user.id]);
    return this.getMine(user);
  }

  // Exclusão de conta: cancela no provedor antes de apagar os dados (a transação é a de quem exclui).
  async cancelForAccountDeletion(transaction: DbTransaction, userId: string): Promise<void> {
    const open = await transaction
      .select({ providerSubscriptionId: memberships.providerSubscriptionId })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), inArray(memberships.status, OPEN_STATUSES)));
    for (const membership of open)
      await this.provider.cancelImmediately(membership.providerSubscriptionId);
  }

  // Segunda assinatura vigente para o mesmo CPF ou conta (corrida entre dois checkouts).
  async resolveConflict(providerSubscriptionId: string): Promise<void> {
    await this.provider.refundLatestPayment(
      providerSubscriptionId,
      `membership-conflict:${providerSubscriptionId}`,
    );
    await this.provider.cancelImmediately(providerSubscriptionId);
  }

  private async loadMine(
    transaction: DbTransaction,
    userId: string,
  ): Promise<MyMembershipResponseDto> {
    const [latest] = await transaction
      .select({ membership: memberships, plan: membershipPlans })
      .from(memberships)
      .innerJoin(membershipPlans, eq(membershipPlans.id, memberships.planId))
      .where(eq(memberships.userId, userId))
      .orderBy(desc(memberships.createdAt))
      .limit(1);
    if (!latest) return { membership: null };
    const current = await findCurrentMembership(transaction, userId);
    const isCurrent = current?.membershipId === latest.membership.id;
    return {
      membership: {
        id: latest.membership.id,
        plan: toMembershipPlanDto(latest.plan),
        status: latest.membership.status,
        current: isCurrent,
        currentPeriodEnd: latest.membership.currentPeriodEnd?.toISOString() ?? null,
        cancelAtPeriodEnd: latest.membership.cancelAtPeriodEnd,
        withdrawalDeadline: latest.membership.withdrawalDeadline?.toISOString() ?? null,
        feeDiscount: {
          month: membershipMonthOf(new Date()),
          ticketsUsed: isCurrent ? current.feeDiscountTicketsUsed : 0,
          monthlyTickets: latest.plan.feeDiscountMonthlyTickets,
        },
      },
    };
  }
}
