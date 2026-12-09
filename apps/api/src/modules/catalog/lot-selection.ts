import type { Availability } from '@meurole/contracts';

export interface LotStock {
  id: string;
  sequence: number;
  quantity: number;
  held: number;
  sold: number;
  startsAt: Date | null;
  endsAt: Date | null;
}

const LOW_STOCK_RATIO = 0.1;
const LOW_STOCK_ABSOLUTE = 20;

export function remainingOf(lot: LotStock): number {
  return lot.quantity - lot.held - lot.sold;
}

function isWithinPeriod(lot: LotStock, now: Date): boolean {
  return (!lot.startsAt || lot.startsAt <= now) && (!lot.endsAt || lot.endsAt > now);
}

function hasNotEnded(lot: LotStock, now: Date): boolean {
  return !lot.endsAt || lot.endsAt > now;
}

// Lote vigente: o de menor sequência dentro do período e com estoque.
// Virada automática: quando um lote esgota ou vence, o próximo passa a valer sozinho.
export function selectCurrentLot<Lot extends LotStock>(
  lots: Lot[],
  now: Date,
  quantityWanted = 1,
): Lot | undefined {
  return [...lots]
    .sort((first, second) => first.sequence - second.sequence)
    .find((lot) => isWithinPeriod(lot, now) && remainingOf(lot) >= quantityWanted);
}

export function availabilityOf(lots: LotStock[], now: Date): Availability {
  const sellableLots = lots.filter((lot) => hasNotEnded(lot, now));
  const remaining = sellableLots.reduce((total, lot) => total + Math.max(remainingOf(lot), 0), 0);
  if (remaining === 0) return 'sold_out';
  if (!selectCurrentLot(lots, now)) return 'not_on_sale';

  const totalQuantity = sellableLots.reduce((total, lot) => total + lot.quantity, 0);
  const isLow = remaining <= LOW_STOCK_ABSOLUTE || remaining <= totalQuantity * LOW_STOCK_RATIO;
  return isLow ? 'low' : 'available';
}
