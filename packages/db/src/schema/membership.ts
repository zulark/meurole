import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { app } from './app-schema.js';
import { createdAtColumn, updatedAtColumn } from './columns.js';
import { users } from './identity.js';

export const membershipBillingIntervalEnum = app.enum('membership_billing_interval', [
  'month',
  'year',
]);
export const membershipStatusEnum = app.enum('membership_status', [
  'incomplete',
  'active',
  'past_due',
  'canceled',
  'expired',
]);

// Catálogo de planos do Clube Rolezeiro. As vantagens ficam em colunas para o pedido ler com tipo;
// mensal e anual do mesmo nível são duas linhas.
export const membershipPlans = app.table(
  'membership_plans',
  {
    id: uuid().primaryKey(),
    code: text().notNull(),
    name: text().notNull(),
    billingInterval: membershipBillingIntervalEnum().notNull(),
    priceCents: bigint({ mode: 'number' }).notNull(),
    providerPriceId: text().notNull(),
    feeDiscountBasisPoints: integer().notNull(),
    feeDiscountMonthlyTickets: integer().notNull(),
    feeDiscountOverflowBasisPoints: integer().notNull().default(0),
    membersWindowTicketLimit: integer().notNull(),
    extendedRefund: boolean().notNull().default(false),
    active: boolean().notNull().default(true),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    uniqueIndex('membership_plans_code_interval_unique').on(table.code, table.billingInterval),
    uniqueIndex('membership_plans_provider_price_unique').on(table.providerPriceId),
    check(
      'membership_plans_values_valid',
      sql`${table.priceCents} >= 0 and ${table.feeDiscountBasisPoints} between 0 and 10000 and ${table.feeDiscountOverflowBasisPoints} between 0 and 10000 and ${table.feeDiscountMonthlyTickets} >= 0 and ${table.membersWindowTicketLimit} >= 0`,
    ),
  ],
);

// Uma linha por assinatura, espelho do provedor de cobrança: só o webhook (papel do worker) escreve.
export const memberships = app.table(
  'memberships',
  {
    id: uuid().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    planId: uuid()
      .notNull()
      .references(() => membershipPlans.id, { onDelete: 'restrict' }),
    // Cópia do CPF da conta: uma assinatura vigente por CPF. Apagado na exclusão de conta.
    cpfHash: text(),
    status: membershipStatusEnum().notNull().default('incomplete'),
    provider: text().notNull(),
    providerCustomerId: text().notNull(),
    providerSubscriptionId: text().notNull(),
    currentPeriodStart: timestamp({ withTimezone: true }),
    currentPeriodEnd: timestamp({ withTimezone: true }),
    cancelAtPeriodEnd: boolean().notNull().default(false),
    withdrawalDeadline: timestamp({ withTimezone: true }),
    startedAt: timestamp({ withTimezone: true }),
    canceledAt: timestamp({ withTimezone: true }),
    endedAt: timestamp({ withTimezone: true }),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    uniqueIndex('memberships_provider_subscription_unique').on(
      table.provider,
      table.providerSubscriptionId,
    ),
    uniqueIndex('memberships_one_current_per_cpf')
      .on(table.cpfHash)
      .where(sql`${table.status} in ('incomplete', 'active', 'past_due')`),
    uniqueIndex('memberships_one_current_per_user')
      .on(table.userId)
      .where(sql`${table.status} in ('incomplete', 'active', 'past_due')`),
    index('memberships_period_end_idx').on(table.currentPeriodEnd),
  ],
);
