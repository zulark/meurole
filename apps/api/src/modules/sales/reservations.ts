import { orderItems, type orders } from '@meurole/db';
import { eq, sql } from 'drizzle-orm';
import type { DbTransaction } from '../../platform/db/db.service.js';
import { membershipMonthOf } from '../membership/membership-lookup.js';

export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;

// Contadores sem limite configurado também são mantidos, para que um limite criado depois
// já enxergue as compras anteriores.
export const UNLIMITED = 2_147_483_647;

export const QUOTA_SCOPES = {
  eventCpf: 'event_cpf',
  windowUser: 'window_user',
  sessionHalf: 'session_half',
  // Clube Rolezeiro: teto mensal de desconto (subject = AAAA-MM) e aniversário (subject = AAAA).
  memberFeeMonth: 'member_fee_month',
  memberBirthday: 'member_birthday',
} as const;
export const ALL_SUBJECTS = 'all';

export function quantityByLot(items: Pick<OrderItemRow, 'lotId'>[]): Map<string, number> {
  const quantities = new Map<string, number>();
  for (const item of items) quantities.set(item.lotId, (quantities.get(item.lotId) ?? 0) + 1);
  return quantities;
}

export function halfPriceCountOf(items: Pick<OrderItemRow, 'priceVariant'>[]): number {
  return items.filter((item) => item.priceVariant === 'half').length;
}

export interface QuotaUsage {
  scope: (typeof QUOTA_SCOPES)[keyof typeof QUOTA_SCOPES];
  scopeId: string;
  subject: string;
  amount: number;
}

// Benefícios do clube que o pedido consumiu, lidos do tipo de desconto de cada item: cada item
// member_month gastou uma unidade do teto do mês e qualquer item member_birthday gastou o
// aniversário do ano. member_overflow não consumiu cota. O mês e o ano são os da criação do
// pedido em São Paulo, os mesmos usados na reserva.
export function memberQuotaUsageOf(
  order: Pick<OrderRow, 'membershipId' | 'createdAt'>,
  items: Pick<OrderItemRow, 'feeDiscountKind'>[],
): QuotaUsage[] {
  if (!order.membershipId) return [];
  const month = membershipMonthOf(order.createdAt);
  const usage: QuotaUsage[] = [];
  const monthTickets = items.filter((item) => item.feeDiscountKind === 'member_month').length;
  if (monthTickets > 0) {
    usage.push({
      scope: QUOTA_SCOPES.memberFeeMonth,
      scopeId: order.membershipId,
      subject: month,
      amount: monthTickets,
    });
  }
  if (items.some((item) => item.feeDiscountKind === 'member_birthday')) {
    usage.push({
      scope: QUOTA_SCOPES.memberBirthday,
      scopeId: order.membershipId,
      subject: month.slice(0, 4),
      amount: 1,
    });
  }
  return usage;
}

export async function reserveQuota(
  transaction: DbTransaction,
  scope: string,
  scopeId: string,
  subject: string,
  amount: number,
  maximum: number,
): Promise<boolean> {
  const [row] = await transaction.execute<{ reserved: boolean }>(
    sql`select app.reserve_quota(${scope}, ${scopeId}::uuid, ${subject}, ${amount}::int, ${maximum}::int) as reserved`,
  );
  return row?.reserved === true;
}

export async function reserveLotStock(
  transaction: DbTransaction,
  lotId: string,
  amount: number,
): Promise<boolean> {
  const [row] = await transaction.execute<{ reserved: boolean }>(
    sql`select app.reserve_lot_stock(${lotId}::uuid, ${amount}::int) as reserved`,
  );
  return row?.reserved === true;
}

export async function consumeAccessCode(
  transaction: DbTransaction,
  salesWindowId: string,
  codeHash: string,
): Promise<string | null> {
  const [row] = await transaction.execute<{ accessCodeId: string | null }>(
    sql`select app.consume_access_code(${salesWindowId}::uuid, ${codeHash}) as "accessCodeId"`,
  );
  return row?.accessCodeId ?? null;
}

export async function isOnAccessList(
  transaction: DbTransaction,
  salesWindowId: string,
  identifierHashes: string[],
): Promise<boolean> {
  const [row] = await transaction.execute<{ listed: boolean }>(
    sql`select app.is_on_access_list(${salesWindowId}::uuid, array[${sql.join(
      identifierHashes.map((identifierHash) => sql`${identifierHash}`),
      sql`, `,
    )}]::text[]) as listed`,
  );
  return row?.listed === true;
}

// Devolve estoque, cotas, uso de código e benefícios do clube de um pedido que não foi pago.
// Pedido pago e reembolsado depois não passa por aqui: o teto mensal gasto não volta.
// Retorna o que voltou para cada lote, para devolver também ao portão do Redis após o commit.
export async function releaseReservation(
  transaction: DbTransaction,
  order: OrderRow,
): Promise<Map<string, number>> {
  const items = await transaction
    .select({
      lotId: orderItems.lotId,
      priceVariant: orderItems.priceVariant,
      feeDiscountKind: orderItems.feeDiscountKind,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));
  const releasedByLot = quantityByLot(items);
  const ticketCount = items.length;
  const halfPriceCount = halfPriceCountOf(items);

  for (const [lotId, quantity] of releasedByLot) {
    await transaction.execute(sql`select app.release_lot_stock(${lotId}::uuid, ${quantity}::int)`);
  }
  await releaseQuota(
    transaction,
    QUOTA_SCOPES.eventCpf,
    order.eventId,
    order.buyerCpfHash,
    ticketCount,
  );
  await releaseQuota(
    transaction,
    QUOTA_SCOPES.windowUser,
    order.salesWindowId,
    order.userId,
    ticketCount,
  );
  if (halfPriceCount > 0) {
    await releaseQuota(
      transaction,
      QUOTA_SCOPES.sessionHalf,
      order.sessionId,
      ALL_SUBJECTS,
      halfPriceCount,
    );
  }
  if (order.accessCodeId) {
    await transaction.execute(sql`select app.release_access_code(${order.accessCodeId}::uuid)`);
  }
  for (const usage of memberQuotaUsageOf(order, items)) {
    await releaseQuota(transaction, usage.scope, usage.scopeId, usage.subject, usage.amount);
  }
  return releasedByLot;
}

export async function releaseQuota(
  transaction: DbTransaction,
  scope: string,
  scopeId: string,
  subject: string,
  amount: number,
): Promise<void> {
  await transaction.execute(
    sql`select app.release_quota(${scope}, ${scopeId}::uuid, ${subject}, ${amount}::int)`,
  );
}
