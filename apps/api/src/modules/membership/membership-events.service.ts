import { Inject, Injectable, Logger } from '@nestjs/common';
import type { MembershipStatus } from '@meurole/contracts';
import { DB_ROLES, membershipPlans, memberships, newId, paymentEvents, users } from '@meurole/db';
import { and, eq } from 'drizzle-orm';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { isUniqueViolation } from '../../platform/errors/postgres-errors.js';
import type { DomainEvent } from '../../platform/outbox/domain-events.js';
import { recordDomainEvent } from '../../platform/outbox/outbox.js';
import {
  BILLING_PROVIDER,
  type BillingProvider,
  type ProviderSubscription,
  type ProviderSubscriptionEvent,
} from '../payments/billing-provider.js';
import { MembershipLookup } from './membership-lookup.js';

export type MembershipEventOutcome = 'processed' | 'duplicate' | 'ignored';

const SYSTEM = { role: DB_ROLES.worker };
const WITHDRAWAL_PERIOD_MS = 7 * 86_400_000;
// payment_events é compartilhada com o webhook de pagamentos; o prefixo evita que o mesmo evento
// do Stripe, entregue aos dois endpoints, seja tratado como duplicado por um deles.
const EVENT_ID_PREFIX = 'billing:';

const CURRENT_STATUSES: readonly MembershipStatus[] = ['active', 'past_due'];
const ENDED_STATUSES: readonly MembershipStatus[] = ['canceled', 'expired'];

type MembershipRow = typeof memberships.$inferSelect;

class SubscriptionNotResolvable extends Error {}

// Transições de estado que viram evento de domínio (e-mails e afins entram depois).
export function membershipTransitionEvents(
  previousStatus: MembershipStatus | null,
  nextStatus: MembershipStatus,
): ('MembershipActivated' | 'MembershipCanceled')[] {
  const wasCurrent = previousStatus !== null && CURRENT_STATUSES.includes(previousStatus);
  const wasEnded = previousStatus !== null && ENDED_STATUSES.includes(previousStatus);
  if (CURRENT_STATUSES.includes(nextStatus) && !wasCurrent) return ['MembershipActivated'];
  if (ENDED_STATUSES.includes(nextStatus) && !wasEnded && previousStatus !== null)
    return ['MembershipCanceled'];
  return [];
}

// Webhook do Stripe Billing: deduplica pelo id do evento e espelha a assinatura em memberships,
// com os eventos de domínio na mesma transação. Depois do commit, apaga o cache da pessoa.
@Injectable()
export class MembershipEventsService {
  private readonly logger = new Logger(MembershipEventsService.name);

  constructor(
    private readonly db: DbService,
    private readonly lookup: MembershipLookup,
    @Inject(BILLING_PROVIDER) private readonly provider: BillingProvider,
  ) {}

  async handleWebhook(
    rawBody: Buffer,
    signature: string | undefined,
  ): Promise<MembershipEventOutcome> {
    return this.process(this.provider.parseWebhook(rawBody, signature));
  }

  async process(event: ProviderSubscriptionEvent): Promise<MembershipEventOutcome> {
    const affectedUserIds: string[] = [];
    const outcome = await this.db.transaction(SYSTEM, async (transaction) => {
      const storedEventId = EVENT_ID_PREFIX + event.eventId;
      const inserted = await transaction
        .insert(paymentEvents)
        .values({
          id: storedEventId,
          provider: this.provider.name,
          type: event.providerType,
          payload: event.payload,
        })
        .onConflictDoNothing()
        .returning({ id: paymentEvents.id });
      if (inserted.length === 0) return 'duplicate' as const;

      const result = await this.apply(transaction, event, affectedUserIds);
      await transaction
        .update(paymentEvents)
        .set({ processedAt: new Date() })
        .where(eq(paymentEvents.id, storedEventId));
      return result;
    });
    await this.lookup.forget(affectedUserIds);
    return outcome;
  }

  private async apply(
    transaction: DbTransaction,
    event: ProviderSubscriptionEvent,
    affectedUserIds: string[],
  ): Promise<MembershipEventOutcome> {
    switch (event.kind) {
      case 'checkout_completed':
        return this.applyCheckoutCompleted(transaction, event);
      case 'subscription_updated':
      case 'subscription_deleted':
        if (!event.subscription) return 'ignored';
        return this.applySubscription(
          transaction,
          event.kind === 'subscription_deleted'
            ? { ...event.subscription, status: 'canceled' }
            : event.subscription,
          affectedUserIds,
        );
      case 'invoice_paid':
      case 'invoice_payment_failed':
        return this.applyInvoice(transaction, event);
      case 'ignored':
        return 'ignored';
    }
  }

  private async applyCheckoutCompleted(
    transaction: DbTransaction,
    event: ProviderSubscriptionEvent,
  ): Promise<MembershipEventOutcome> {
    if (!event.userId || !event.customerId) return 'ignored';
    await transaction
      .update(users)
      .set({ providerCustomerId: event.customerId })
      .where(eq(users.id, event.userId));
    return 'processed';
  }

  private async applySubscription(
    transaction: DbTransaction,
    subscription: ProviderSubscription,
    affectedUserIds: string[],
  ): Promise<MembershipEventOutcome> {
    const [existing] = await transaction
      .select()
      .from(memberships)
      .where(
        and(
          eq(memberships.provider, this.provider.name),
          eq(memberships.providerSubscriptionId, subscription.subscriptionId),
        ),
      )
      .for('update');

    // Cancelada no provedor é definitivo: evento antigo que chega atrasado não reabre.
    if (existing?.status === 'canceled' && subscription.status !== 'canceled') return 'ignored';

    const planId = await this.resolvePlanId(transaction, subscription.priceId, existing);
    const userId = await this.resolveUserId(transaction, subscription, existing);
    affectedUserIds.push(userId);

    const mirroredFields = {
      planId,
      status: subscription.status,
      providerCustomerId: subscription.customerId,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      canceledAt: subscription.canceledAt,
      endedAt:
        subscription.endedAt ??
        (ENDED_STATUSES.includes(subscription.status) ? (existing?.endedAt ?? new Date()) : null),
    };

    let membership: MembershipRow;
    try {
      // Savepoint: o índice de uma assinatura vigente por CPF e por conta pode recusar a linha.
      membership = await transaction.transaction(async (savepoint) =>
        existing
          ? this.updateMembership(savepoint, existing.id, mirroredFields)
          : this.insertMembership(savepoint, userId, subscription, mirroredFields),
      );
    } catch (error) {
      if (
        isUniqueViolation(error, 'memberships_one_current_per_cpf') ||
        isUniqueViolation(error, 'memberships_one_current_per_user')
      ) {
        this.logger.warn(
          { subscriptionId: subscription.subscriptionId, userId },
          'segunda assinatura vigente para o mesmo CPF ou conta; será cancelada e devolvida',
        );
        await recordDomainEvent(transaction, {
          type: 'MembershipConflicted',
          aggregate: 'user',
          aggregateId: userId,
          payload: { providerSubscriptionId: subscription.subscriptionId, userId },
        });
        return 'processed';
      }
      throw error;
    }

    for (const type of membershipTransitionEvents(existing?.status ?? null, membership.status)) {
      await recordDomainEvent(transaction, membershipEvent(type, membership.id));
    }
    return 'processed';
  }

  private async insertMembership(
    transaction: DbTransaction,
    userId: string,
    subscription: ProviderSubscription,
    mirroredFields: Partial<MembershipRow> & Pick<MembershipRow, 'planId' | 'status'>,
  ): Promise<MembershipRow> {
    const [account] = await transaction
      .select({ cpfHash: users.cpfHash })
      .from(users)
      .where(eq(users.id, userId));
    const [previous] = await transaction
      .select({ id: memberships.id })
      .from(memberships)
      .where(eq(memberships.userId, userId))
      .limit(1);
    const startedAt = subscription.startedAt ?? new Date();
    const [inserted] = await transaction
      .insert(memberships)
      .values({
        ...mirroredFields,
        id: newId(),
        userId,
        cpfHash: account?.cpfHash ?? null,
        provider: this.provider.name,
        providerCustomerId: subscription.customerId,
        providerSubscriptionId: subscription.subscriptionId,
        startedAt,
        // Arrependimento (CDC, art. 49) só na primeira assinatura da conta.
        withdrawalDeadline: previous ? null : new Date(startedAt.getTime() + WITHDRAWAL_PERIOD_MS),
      })
      .returning();
    return inserted!;
  }

  private async updateMembership(
    transaction: DbTransaction,
    membershipId: string,
    mirroredFields: Partial<MembershipRow>,
  ): Promise<MembershipRow> {
    const [updated] = await transaction
      .update(memberships)
      .set(mirroredFields)
      .where(eq(memberships.id, membershipId))
      .returning();
    return updated!;
  }

  private async resolvePlanId(
    transaction: DbTransaction,
    priceId: string | null,
    existing: MembershipRow | undefined,
  ): Promise<string> {
    if (priceId) {
      const [plan] = await transaction
        .select({ id: membershipPlans.id })
        .from(membershipPlans)
        .where(eq(membershipPlans.providerPriceId, priceId));
      if (plan) return plan.id;
    }
    if (existing) return existing.planId;
    // Price sem plano cadastrado: erro faz o provedor reenviar depois de corrigido o seed.
    throw new SubscriptionNotResolvable(`price ${priceId ?? '(vazio)'} sem plano cadastrado`);
  }

  private async resolveUserId(
    transaction: DbTransaction,
    subscription: ProviderSubscription,
    existing: MembershipRow | undefined,
  ): Promise<string> {
    if (existing) return existing.userId;
    if (subscription.userId) return subscription.userId;
    const [account] = await transaction
      .select({ id: users.id })
      .from(users)
      .where(eq(users.providerCustomerId, subscription.customerId))
      .limit(1);
    if (account) return account.id;
    throw new SubscriptionNotResolvable(
      `assinatura ${subscription.subscriptionId} sem conta associada`,
    );
  }

  private async applyInvoice(
    transaction: DbTransaction,
    event: ProviderSubscriptionEvent,
  ): Promise<MembershipEventOutcome> {
    if (!event.subscriptionId) return 'ignored';
    const [membership] = await transaction
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.provider, this.provider.name),
          eq(memberships.providerSubscriptionId, event.subscriptionId),
        ),
      );
    if (!membership) return 'ignored';
    if (event.kind === 'invoice_payment_failed') {
      await recordDomainEvent(
        transaction,
        membershipEvent('MembershipPaymentFailed', membership.id),
      );
      return 'processed';
    }
    // A primeira fatura já gera MembershipActivated; renovação é só a cobrança de ciclo.
    if (event.billingReason !== 'subscription_cycle') return 'ignored';
    await recordDomainEvent(transaction, membershipEvent('MembershipRenewed', membership.id));
    return 'processed';
  }
}

export function membershipEvent(
  type:
    | 'MembershipActivated'
    | 'MembershipRenewed'
    | 'MembershipPaymentFailed'
    | 'MembershipCanceled'
    | 'MembershipExpired',
  membershipId: string,
): DomainEvent {
  return { type, aggregate: 'membership', aggregateId: membershipId, payload: { membershipId } };
}
