import {
  defaultHalfPriceQuota,
  discountedFeeOf,
  feeDiscountOrderOf,
  isBirthdayMonth,
  memberFeeOf,
  serviceFeeOf,
  unitPriceOf,
} from './pricing.js';

const ROLEZEIRO = { feeDiscountBasisPoints: 5_000, feeDiscountOverflowBasisPoints: 0 };
const ROLEZEIRO_MAIS = { feeDiscountBasisPoints: 10_000, feeDiscountOverflowBasisPoints: 5_000 };

describe('pricing', () => {
  it('meia usa o preço explícito do lote ou metade do inteiro', () => {
    expect(unitPriceOf({ priceCents: 10_000, halfPriceCents: 4_500 }, 'half')).toBe(4_500);
    expect(unitPriceOf({ priceCents: 10_001, halfPriceCents: null }, 'half')).toBe(5_000);
    expect(unitPriceOf({ priceCents: 10_000, halfPriceCents: 4_500 }, 'full')).toBe(10_000);
  });

  it('taxa de serviço = percentual arredondado + fixo; ingresso grátis não paga taxa', () => {
    expect(serviceFeeOf(10_000, { basisPoints: 1_000, fixedCents: 200 })).toBe(1_200);
    expect(serviceFeeOf(3_333, { basisPoints: 1_000, fixedCents: 0 })).toBe(333);
    expect(serviceFeeOf(0, { basisPoints: 1_000, fixedCents: 200 })).toBe(0);
  });

  it('cota legal de meia é 40% arredondado para baixo', () => {
    expect(defaultHalfPriceQuota(1_000)).toBe(400);
    expect(defaultHalfPriceQuota(7)).toBe(2);
  });

  it('desconto do clube na taxa arredonda o desconto para o centavo mais próximo', () => {
    expect(discountedFeeOf(1_000, 5_000)).toBe(500);
    expect(discountedFeeOf(333, 5_000)).toBe(166);
    expect(discountedFeeOf(1_000, 10_000)).toBe(0);
    expect(discountedFeeOf(1_000, 0)).toBe(1_000);
    expect(discountedFeeOf(0, 5_000)).toBe(0);
  });

  it('dentro do teto vale o desconto do plano; depois, o desconto reduzido', () => {
    expect(memberFeeOf(1_200, 'member_month', ROLEZEIRO)).toEqual({
      feeCents: 600,
      feeDiscountCents: 600,
      feeDiscountKind: 'member_month',
    });
    expect(memberFeeOf(1_200, 'member_month', ROLEZEIRO_MAIS)).toEqual({
      feeCents: 0,
      feeDiscountCents: 1_200,
      feeDiscountKind: 'member_month',
    });
    expect(memberFeeOf(1_200, 'member_overflow', ROLEZEIRO_MAIS)).toEqual({
      feeCents: 600,
      feeDiscountCents: 600,
      feeDiscountKind: 'member_overflow',
    });
  });

  it('depois do teto sem desconto reduzido a taxa fica cheia e sem marca do clube', () => {
    expect(memberFeeOf(1_200, 'member_overflow', ROLEZEIRO)).toEqual({
      feeCents: 1_200,
      feeDiscountCents: 0,
      feeDiscountKind: null,
    });
  });

  it('aniversário zera a taxa em qualquer plano', () => {
    expect(memberFeeOf(1_201, 'member_birthday', ROLEZEIRO)).toEqual({
      feeCents: 0,
      feeDiscountCents: 1_201,
      feeDiscountKind: 'member_birthday',
    });
  });

  it('teto mensal: o tipo fica gravado mesmo quando o arredondamento zera o desconto', () => {
    expect(memberFeeOf(1, 'member_month', { ...ROLEZEIRO, feeDiscountBasisPoints: 100 })).toEqual({
      feeCents: 1,
      feeDiscountCents: 0,
      feeDiscountKind: 'member_month',
    });
  });

  it('ingressos sem taxa (grátis) não disputam o teto; os de maior taxa vêm primeiro', () => {
    expect(feeDiscountOrderOf([500, 0, 1_200, 500])).toEqual([2, 0, 3]);
    expect(feeDiscountOrderOf([0, 0])).toEqual([]);
  });

  it('mês de aniversário compara só o mês', () => {
    expect(isBirthdayMonth('1995-03-28', '2027-03')).toBe(true);
    expect(isBirthdayMonth('1995-04-01', '2027-03')).toBe(false);
    expect(isBirthdayMonth(null, '2027-03')).toBe(false);
  });
});
