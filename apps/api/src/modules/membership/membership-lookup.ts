import { Inject, Injectable, Logger } from '@nestjs/common';
import type { MembershipBillingInterval, MembershipPlanCode } from '@meurole/contracts';
import { sql } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { DbService, type DbTransaction } from '../../platform/db/db.service.js';
import { REDIS } from '../../platform/redis/redis.module.js';

export interface CurrentMembershipPlan {
  id: string;
  code: MembershipPlanCode;
  billingInterval: MembershipBillingInterval;
  feeDiscountBasisPoints: number;
  feeDiscountMonthlyTickets: number;
  feeDiscountOverflowBasisPoints: number;
  membersWindowTicketLimit: number;
  extendedRefund: boolean;
}

export interface CurrentMembership {
  membershipId: string;
  status: 'active' | 'past_due';
  currentPeriodEnd: Date;
  // Ingressos que já receberam o desconto na taxa no mês corrente (fuso de São Paulo).
  feeDiscountTicketsUsed: number;
  plan: CurrentMembershipPlan;
}

interface CurrentMembershipRow extends Record<string, unknown> {
  context_user_id: string | null;
  membership_id: string | null;
  plan_id: string;
  plan_code: MembershipPlanCode;
  billing_interval: MembershipBillingInterval;
  fee_discount_basis_points: number;
  fee_discount_monthly_tickets: number;
  fee_discount_overflow_basis_points: number;
  members_window_ticket_limit: number;
  extended_refund: boolean;
  status: 'active' | 'past_due';
  current_period_end: Date | string;
  fee_discount_tickets_used: number;
}

const CACHE_TTL_SECONDS = 60;
const TIME_ZONE = 'America/Sao_Paulo';
const cacheKey = (userId: string) => `membership:${userId}`;

// Mês corrente no fuso de São Paulo (AAAA-MM), a chave do teto mensal de desconto.
export function membershipMonthOf(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part('year')}-${part('month')}`;
}

// Assinatura vigente (ativa ou em nova tentativa de cobrança, dentro do período), lida pela função
// app.current_membership() na transação de quem chama. A transação precisa estar no contexto da
// própria pessoa (userContext): é o que vale para pré-venda e desconto.
export async function findCurrentMembership(
  transaction: DbTransaction,
  userId: string,
): Promise<CurrentMembership | null> {
  const rows = await transaction.execute<CurrentMembershipRow>(sql`
    select app.current_user_id() as context_user_id, membership.*
      from (select 1) as anchor
      left join app.current_membership() as membership on true`);
  const row = rows[0];
  if (row?.context_user_id !== userId)
    throw new Error('findCurrentMembership exige a transação no contexto da própria pessoa');
  if (!row.membership_id) return null;
  return {
    membershipId: row.membership_id,
    status: row.status,
    currentPeriodEnd: new Date(row.current_period_end),
    feeDiscountTicketsUsed: Number(row.fee_discount_tickets_used),
    plan: {
      id: row.plan_id,
      code: row.plan_code,
      billingInterval: row.billing_interval,
      feeDiscountBasisPoints: row.fee_discount_basis_points,
      feeDiscountMonthlyTickets: row.fee_discount_monthly_tickets,
      feeDiscountOverflowBasisPoints: row.fee_discount_overflow_basis_points,
      membersWindowTicketLimit: row.members_window_ticket_limit,
      extendedRefund: row.extended_refund,
    },
  };
}

// Leitura com cache no Redis (60 s) para quem só precisa acelerar, como a fila virtual.
// Sem Redis, ou com o Redis fora do ar, lê direto do banco. Pedido usa findCurrentMembership.
@Injectable()
export class MembershipLookup {
  private readonly logger = new Logger(MembershipLookup.name);

  constructor(
    private readonly db: DbService,
    @Inject(REDIS) private readonly redis: Redis | null,
  ) {}

  async findCurrent(userId: string): Promise<CurrentMembership | null> {
    const cached = await this.readCache(userId);
    if (cached !== undefined) return cached;
    const membership = await this.db.transaction({ userId }, (transaction) =>
      findCurrentMembership(transaction, userId),
    );
    await this.writeCache(userId, membership);
    return membership;
  }

  // Chamado depois do commit de qualquer mudança na assinatura.
  async forget(userIds: string[]): Promise<void> {
    if (!this.redis || userIds.length === 0) return;
    try {
      await this.redis.del(...userIds.map(cacheKey));
    } catch (error) {
      this.logger.warn({ error }, 'não foi possível invalidar o cache de assinatura');
    }
  }

  private async readCache(userId: string): Promise<CurrentMembership | null | undefined> {
    if (!this.redis) return undefined;
    try {
      const raw = await this.redis.get(cacheKey(userId));
      if (raw === null) return undefined;
      const parsed = JSON.parse(raw) as
        | (Omit<CurrentMembership, 'currentPeriodEnd'> & {
            currentPeriodEnd: string;
          })
        | null;
      if (!parsed) return null;
      const membership = { ...parsed, currentPeriodEnd: new Date(parsed.currentPeriodEnd) };
      return membership.currentPeriodEnd > new Date() ? membership : null;
    } catch {
      return undefined;
    }
  }

  private async writeCache(userId: string, membership: CurrentMembership | null): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.set(cacheKey(userId), JSON.stringify(membership), 'EX', CACHE_TTL_SECONDS);
    } catch {
      // Cache é só aceleração: sem ele a próxima leitura vai ao banco.
    }
  }
}
