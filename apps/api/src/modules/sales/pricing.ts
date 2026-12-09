// Lei 12.933/2013: meia-entrada limitada a 40% dos ingressos disponíveis.
const HALF_PRICE_LEGAL_SHARE = 0.4;

export interface PricedLot {
  priceCents: number;
  halfPriceCents: number | null;
}

export interface ServiceFee {
  basisPoints: number;
  fixedCents: number;
}

export function unitPriceOf(lot: PricedLot, priceVariant: 'full' | 'half'): number {
  if (priceVariant === 'full') return lot.priceCents;
  return lot.halfPriceCents ?? Math.floor(lot.priceCents / 2);
}

// Ingresso gratuito não paga taxa.
export function serviceFeeOf(unitPriceCents: number, fee: ServiceFee): number {
  if (unitPriceCents === 0) return 0;
  return Math.round((unitPriceCents * fee.basisPoints) / 10_000) + fee.fixedCents;
}

export function defaultHalfPriceQuota(totalTickets: number): number {
  return Math.floor(totalTickets * HALF_PRICE_LEGAL_SHARE);
}
