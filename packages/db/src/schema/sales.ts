import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { app } from './app-schema.js';
import { accessCodes, eventSessions, events, lots, salesWindows, ticketTypes } from './catalog.js';
import { createdAtColumn, updatedAtColumn } from './columns.js';
import { users } from './identity.js';
import { memberships } from './membership.js';
import { organizations } from './organizations.js';

export const orderStatusEnum = app.enum('order_status', [
  'awaiting_payment',
  'paid',
  'fulfilled',
  'expired',
  'canceled',
  'late_paid',
  'refunded',
  'partially_refunded',
]);
export const priceVariantEnum = app.enum('price_variant', ['full', 'half']);
export const paymentMethodEnum = app.enum('payment_method', ['pix', 'card']);
export const paymentStatusEnum = app.enum('payment_status', [
  'pending',
  'requires_action',
  'succeeded',
  'failed',
  'canceled',
]);
export const ticketStatusEnum = app.enum('ticket_status', ['valid', 'used', 'canceled']);
// De onde veio o desconto do clube na taxa do ingresso. Decide o que a liberação da reserva devolve:
// só member_month gastou o teto mensal e só member_birthday gastou o benefício do ano.
export const feeDiscountKindEnum = app.enum('fee_discount_kind', [
  'member_month',
  'member_overflow',
  'member_birthday',
]);

const organizationIdColumn = () =>
  uuid()
    .notNull()
    .references(() => organizations.id, { onDelete: 'restrict' });

// Contadores de limite com linha de controle: limite por CPF no evento, por usuário na janela
// e cota de meia-entrada da sessão. Só são alterados por funções do banco (UPDATE condicional).
export const quotaCounters = app.table(
  'quota_counters',
  {
    scope: text({
      enum: ['event_cpf', 'window_user', 'session_half', 'member_fee_month', 'member_birthday'],
    }).notNull(),
    scopeId: uuid().notNull(),
    subject: text().notNull(),
    used: integer().notNull().default(0),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    primaryKey({ columns: [table.scope, table.scopeId, table.subject] }),
    check('quota_counters_used_non_negative', sql`${table.used} >= 0`),
  ],
);

// No MVP (só pista) o pedido é a própria reserva: nasce aguardando pagamento, segura o estoque
// com o preço congelado e expira sozinho. Lugar marcado (pós-MVP) traz de volta a entidade hold.
export const orders = app.table(
  'orders',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'restrict' }),
    sessionId: uuid()
      .notNull()
      .references(() => eventSessions.id, { onDelete: 'restrict' }),
    salesWindowId: uuid()
      .notNull()
      .references(() => salesWindows.id, { onDelete: 'restrict' }),
    accessCodeId: uuid().references(() => accessCodes.id, { onDelete: 'restrict' }),
    // Assinatura do clube usada no pedido (janela de membros ou desconto na taxa).
    membershipId: uuid().references(() => memberships.id, { onDelete: 'restrict' }),
    buyerCpfHash: text().notNull(),
    status: orderStatusEnum().notNull().default('awaiting_payment'),
    subtotalCents: bigint({ mode: 'number' }).notNull(),
    feesCents: bigint({ mode: 'number' }).notNull(),
    totalCents: bigint({ mode: 'number' }).notNull(),
    currency: text().notNull().default('brl'),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    paidAt: timestamp({ withTimezone: true }),
    // Pagamento que quitou o pedido; um segundo pagamento aprovado é devolvido à parte.
    paidPaymentId: uuid(),
    fulfilledAt: timestamp({ withTimezone: true }),
    closedAt: timestamp({ withTimezone: true }),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    index('orders_user_created_idx').on(table.userId, table.createdAt),
    index('orders_session_status_idx').on(table.sessionId, table.status),
    index('orders_awaiting_expiry_idx')
      .on(table.expiresAt)
      .where(sql`${table.status} = 'awaiting_payment'`),
    check(
      'orders_amounts_consistent',
      sql`${table.subtotalCents} >= 0 and ${table.feesCents} >= 0 and ${table.totalCents} = ${table.subtotalCents} + ${table.feesCents}`,
    ),
  ],
);

// Um item por ingresso: permite ingresso nominal e emissão idempotente (1 item → 1 ingresso).
export const orderItems = app.table(
  'order_items',
  {
    id: uuid().primaryKey(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    organizationId: organizationIdColumn(),
    userId: uuid().notNull(),
    ticketTypeId: uuid()
      .notNull()
      .references(() => ticketTypes.id, { onDelete: 'restrict' }),
    lotId: uuid()
      .notNull()
      .references(() => lots.id, { onDelete: 'restrict' }),
    // Cópia do nome no momento da compra, como num recibo.
    ticketTypeName: text().notNull(),
    lotName: text().notNull(),
    priceVariant: priceVariantEnum().notNull(),
    unitPriceCents: bigint({ mode: 'number' }).notNull(),
    feeCents: bigint({ mode: 'number' }).notNull(),
    // Desconto do clube na taxa; fee_cents já é o valor cobrado depois dele.
    feeDiscountCents: bigint({ mode: 'number' }).notNull().default(0),
    feeDiscountKind: feeDiscountKindEnum(),
    holderName: text(),
    holderCpfHash: text(),
    holderCpfLastDigits: text(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index('order_items_order_idx').on(table.orderId),
    check(
      'order_items_amounts_non_negative',
      sql`${table.unitPriceCents} >= 0 and ${table.feeCents} >= 0`,
    ),
    check('order_items_fee_discount_non_negative', sql`${table.feeDiscountCents} >= 0`),
  ],
);

export const payments = app.table(
  'payments',
  {
    id: uuid().primaryKey(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    organizationId: organizationIdColumn(),
    userId: uuid().notNull(),
    provider: text().notNull().default('stripe'),
    providerPaymentId: text().notNull(),
    method: paymentMethodEnum().notNull(),
    amountCents: bigint({ mode: 'number' }).notNull(),
    status: paymentStatusEnum().notNull().default('pending'),
    failureReason: text(),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    uniqueIndex('payments_provider_payment_unique').on(table.provider, table.providerPaymentId),
    index('payments_order_idx').on(table.orderId),
    // Um pedido tem no máximo um pagamento em andamento.
    uniqueIndex('payments_one_active_per_order')
      .on(table.orderId)
      .where(sql`${table.status} in ('pending', 'requires_action')`),
  ],
);

// Deduplicação de webhooks: o id do evento do provedor é a chave.
export const paymentEvents = app.table('payment_events', {
  id: text().primaryKey(),
  provider: text().notNull(),
  type: text().notNull(),
  payload: jsonb().notNull(),
  receivedAt: createdAtColumn(),
  processedAt: timestamp({ withTimezone: true }),
});

export const tickets = app.table(
  'tickets',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    orderItemId: uuid()
      .notNull()
      .references(() => orderItems.id, { onDelete: 'restrict' }),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: 'restrict' }),
    sessionId: uuid()
      .notNull()
      .references(() => eventSessions.id, { onDelete: 'restrict' }),
    ticketTypeId: uuid()
      .notNull()
      .references(() => ticketTypes.id, { onDelete: 'restrict' }),
    ownerUserId: uuid().notNull(),
    holderName: text(),
    holderCpfLastDigits: text(),
    priceVariant: priceVariantEnum().notNull(),
    status: ticketStatusEnum().notNull().default('valid'),
    secretEncrypted: text().notNull(),
    issuedAt: createdAtColumn(),
    usedAt: timestamp({ withTimezone: true }),
    // Quem liberou a entrada na portaria.
    checkedInBy: uuid().references(() => users.id),
    canceledAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    // Emissão idempotente: reprocessar o evento de pagamento nunca duplica ingresso.
    uniqueIndex('tickets_order_item_unique').on(table.orderItemId),
    index('tickets_owner_idx').on(table.ownerUserId, table.issuedAt),
    index('tickets_session_idx').on(table.sessionId),
  ],
);

export const refundStatusEnum = app.enum('refund_status', [
  'requested',
  'approved',
  'processing',
  'succeeded',
  'failed',
  'rejected',
]);
export const refundOriginEnum = app.enum('refund_origin', [
  'buyer',
  'event_canceled',
  'late_payment',
  'duplicate_payment',
]);
export const refundBasisEnum = app.enum('refund_basis', [
  'legal_withdrawal',
  'organizer_policy',
  'event_canceled',
  'payment_issue',
]);

export const refunds = app.table(
  'refunds',
  {
    id: uuid().primaryKey(),
    organizationId: organizationIdColumn(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    paymentId: uuid()
      .notNull()
      .references(() => payments.id, { onDelete: 'restrict' }),
    userId: uuid().notNull(),
    requestedBy: uuid(),
    origin: refundOriginEnum().notNull(),
    basis: refundBasisEnum().notNull(),
    status: refundStatusEnum().notNull().default('requested'),
    amountCents: bigint({ mode: 'number' }).notNull(),
    reason: text(),
    // Entra na chave de idempotência do provedor: uma nova tentativa após falha gera outro reembolso.
    providerAttempt: integer().notNull().default(1),
    providerRefundId: text(),
    failureReason: text(),
    rejectionReason: text(),
    decidedBy: uuid(),
    decidedAt: timestamp({ withTimezone: true }),
    processedAt: timestamp({ withTimezone: true }),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    index('refunds_order_idx').on(table.orderId),
    index('refunds_organization_status_idx').on(table.organizationId, table.status),
    uniqueIndex('refunds_provider_refund_unique')
      .on(table.providerRefundId)
      .where(sql`${table.providerRefundId} is not null`),
    // Reembolso automático de um pagamento é criado uma vez só, mesmo com o evento entregue de novo.
    uniqueIndex('refunds_payment_issue_unique')
      .on(table.paymentId, table.origin)
      .where(sql`${table.origin} in ('late_payment', 'duplicate_payment')`),
    check('refunds_amount_positive', sql`${table.amountCents} > 0`),
  ],
);

export const refundItems = app.table(
  'refund_items',
  {
    refundId: uuid()
      .notNull()
      .references(() => refunds.id, { onDelete: 'cascade' }),
    orderItemId: uuid()
      .notNull()
      .references(() => orderItems.id, { onDelete: 'restrict' }),
    organizationId: organizationIdColumn(),
    userId: uuid().notNull(),
    amountCents: bigint({ mode: 'number' }).notNull(),
    // Falso quando o reembolso é rejeitado: o ingresso pode ser pedido de novo.
    active: boolean().notNull().default(true),
  },
  (table) => [
    primaryKey({ columns: [table.refundId, table.orderItemId] }),
    // Um ingresso nunca é reembolsado duas vezes.
    uniqueIndex('refund_items_one_active_per_item')
      .on(table.orderItemId)
      .where(sql`${table.active}`),
  ],
);
