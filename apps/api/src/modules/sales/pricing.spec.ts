import { defaultHalfPriceQuota, serviceFeeOf, unitPriceOf } from './pricing.js';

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
});
