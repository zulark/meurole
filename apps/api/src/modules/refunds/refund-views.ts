import type { RefundDto } from '@meurole/contracts';
import { refundItems, type refunds } from '@meurole/db';
import { inArray } from 'drizzle-orm';
import type { DbTransaction } from '../../platform/db/db.service.js';

export type RefundRow = typeof refunds.$inferSelect;

export async function toRefundDtos(
  transaction: DbTransaction,
  rows: RefundRow[],
): Promise<RefundDto[]> {
  if (rows.length === 0) return [];
  const items = await transaction
    .select({
      refundId: refundItems.refundId,
      orderItemId: refundItems.orderItemId,
      amountCents: refundItems.amountCents,
    })
    .from(refundItems)
    .where(
      inArray(
        refundItems.refundId,
        rows.map((row) => row.id),
      ),
    );
  return rows.map((row) => ({
    id: row.id,
    orderId: row.orderId,
    status: row.status,
    origin: row.origin,
    basis: row.basis,
    amountCents: row.amountCents,
    reason: row.reason,
    failureReason: row.failureReason,
    rejectionReason: row.rejectionReason,
    items: items
      .filter((item) => item.refundId === row.id)
      .map((item) => ({ orderItemId: item.orderItemId, amountCents: item.amountCents })),
    createdAt: row.createdAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    processedAt: row.processedAt?.toISOString() ?? null,
  }));
}
