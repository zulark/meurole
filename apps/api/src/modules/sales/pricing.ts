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

export type FeeDiscountKind = 'member_month' | 'member_overflow' | 'member_birthday';

export interface MemberFeeRates {
  feeDiscountBasisPoints: number;
  feeDiscountOverflowBasisPoints: number;
}

export interface ChargedFee {
  feeCents: number;
  feeDiscountCents: number;
  feeDiscountKind: FeeDiscountKind | null;
}

// Taxa cobrada depois do desconto do clube; o desconto é arredondado para o centavo mais próximo.
export function discountedFeeOf(feeCents: number, discountBasisPoints: number): number {
  return feeCents - Math.round((feeCents * discountBasisPoints) / 10_000);
}

export function fullFeeOf(feeCents: number): ChargedFee {
  return { feeCents, feeDiscountCents: 0, feeDiscountKind: null };
}

// Dentro do teto mensal vale o desconto do plano; depois dele, o desconto reduzido (que pode ser 0);
// no aniversário a taxa sai zerada. O tipo fica gravado mesmo quando o arredondamento zera o
// desconto, porque é ele que diz se o teto mensal foi consumido.
export function memberFeeOf(
  feeCents: number,
  kind: FeeDiscountKind,
  rates: MemberFeeRates,
): ChargedFee {
  const basisPoints =
    kind === 'member_birthday'
      ? 10_000
      : kind === 'member_month'
        ? rates.feeDiscountBasisPoints
        : rates.feeDiscountOverflowBasisPoints;
  const charged = discountedFeeOf(feeCents, basisPoints);
  const feeDiscountCents = feeCents - charged;
  if (kind === 'member_overflow' && feeDiscountCents === 0) return fullFeeOf(feeCents);
  return { feeCents: charged, feeDiscountCents, feeDiscountKind: kind };
}

// Ordem em que os ingressos disputam o teto mensal: só os que pagam taxa, da maior para a menor,
// para o desconto cheio cair onde rende mais.
export function feeDiscountOrderOf(feesCents: number[]): number[] {
  return feesCents
    .map((feeCents, index) => ({ feeCents, index }))
    .filter((entry) => entry.feeCents > 0)
    .sort((left, right) => right.feeCents - left.feeCents || left.index - right.index)
    .map((entry) => entry.index);
}

// birthDate no formato AAAA-MM-DD; month no formato AAAA-MM (mês corrente em São Paulo).
export function isBirthdayMonth(birthDate: string | null, month: string): boolean {
  return birthDate !== null && birthDate.slice(5, 7) === month.slice(5, 7);
}
