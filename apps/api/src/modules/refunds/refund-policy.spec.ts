import { quoteRefund, type QuoteContext, type RefundPolicy } from './refund-policy.js';

const now = new Date('2027-03-10T12:00:00Z');
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
const items = [
  { orderItemId: 'a', unitPriceCents: 10_000, feeCents: 1_000 },
  { orderItemId: 'b', unitPriceCents: 5_000, feeCents: 500 },
];

const BASE_POLICY: RefundPolicy = {
  deadlineHours: null,
  retentionBasisPoints: 0,
  feeRefundable: false,
  autoApprove: true,
  memberOrder: false,
  memberDeadlineHours: null,
};

function context(overrides: Partial<QuoteContext> = {}): QuoteContext {
  return {
    policy: BASE_POLICY,
    items,
    paidAt: hoursFromNow(-24),
    sessionStartsAt: hoursFromNow(24 * 30),
    now,
    ...overrides,
  };
}

describe('quoteRefund', () => {
  it('arrependimento legal: até 7 dias da compra e 48 h antes, integral com taxa', () => {
    const quote = quoteRefund(context());
    expect(quote).toMatchObject({ eligible: true, basis: 'legal_withdrawal', autoApprove: true });
    expect(quote.totalCents).toBe(16_500);
  });

  it('fora dos 7 dias e sem política da empresa: não reembolsa', () => {
    const quote = quoteRefund(context({ paidAt: hoursFromNow(-24 * 8) }));
    expect(quote).toMatchObject({ eligible: false, ineligibleReason: 'refund_window_closed' });
  });

  it('menos de 48 h antes do evento derruba o arrependimento legal', () => {
    const quote = quoteRefund(context({ sessionStartsAt: hoursFromNow(47) }));
    expect(quote.eligible).toBe(false);
  });

  it('política da empresa: retenção sobre o preço, taxa conforme configurado', () => {
    const policy = {
      ...BASE_POLICY,
      deadlineHours: 72,
      retentionBasisPoints: 1_000,
      feeRefundable: false,
      autoApprove: false,
    };
    const quote = quoteRefund(context({ policy, paidAt: hoursFromNow(-24 * 10) }));
    expect(quote).toMatchObject({ eligible: true, basis: 'organizer_policy', autoApprove: false });
    expect(quote.items).toEqual([
      { orderItemId: 'a', amountCents: 9_000 },
      { orderItemId: 'b', amountCents: 4_500 },
    ]);

    const withFee = quoteRefund(
      context({ policy: { ...policy, feeRefundable: true }, paidAt: hoursFromNow(-24 * 10) }),
    );
    expect(withFee.totalCents).toBe(9_000 + 1_000 + 4_500 + 500);
  });

  it('política da empresa respeita o prazo antes da sessão', () => {
    const policy = {
      ...BASE_POLICY,
      deadlineHours: 72,
      retentionBasisPoints: 0,
      feeRefundable: false,
      autoApprove: true,
    };
    const quote = quoteRefund(
      context({ policy, paidAt: hoursFromNow(-24 * 10), sessionStartsAt: hoursFromNow(71) }),
    );
    expect(quote.ineligibleReason).toBe('refund_window_closed');
  });

  it('sessão já começou', () => {
    expect(quoteRefund(context({ sessionStartsAt: hoursFromNow(-1) })).ineligibleReason).toBe(
      'session_started',
    );
  });

  describe('pedido de membro do clube', () => {
    const tenDaysAgo = hoursFromNow(-24 * 10);

    it('a taxa sempre volta, mesmo com política que não devolve taxa', () => {
      const policy = {
        ...BASE_POLICY,
        deadlineHours: 72,
        retentionBasisPoints: 1_000,
        memberOrder: true,
      };
      const quote = quoteRefund(context({ policy, paidAt: tenDaysAgo }));
      expect(quote.items).toEqual([
        { orderItemId: 'a', amountCents: 9_000 + 1_000 },
        { orderItemId: 'b', amountCents: 4_500 + 500 },
      ]);
    });

    it('membro sem prazo da empresa continua sem reembolso fora do arrependimento', () => {
      const quote = quoteRefund(
        context({ policy: { ...BASE_POLICY, memberOrder: true }, paidAt: tenDaysAgo }),
      );
      expect(quote.ineligibleReason).toBe('refund_window_closed');
    });

    it('Mais: prazo de membro amplia o prazo normal', () => {
      const policy = {
        ...BASE_POLICY,
        deadlineHours: 24 * 7,
        memberOrder: true,
        memberDeadlineHours: 24,
      };
      const quote = quoteRefund(
        context({ policy, paidAt: tenDaysAgo, sessionStartsAt: hoursFromNow(30) }),
      );
      expect(quote).toMatchObject({ eligible: true, basis: 'organizer_policy' });
      expect(quote.totalCents).toBe(16_500);

      const tooLate = quoteRefund(
        context({ policy, paidAt: tenDaysAgo, sessionStartsAt: hoursFromNow(23) }),
      );
      expect(tooLate.ineligibleReason).toBe('refund_window_closed');
    });

    it('Mais: prazo de membro vale mesmo sem política para o público', () => {
      const policy = { ...BASE_POLICY, memberOrder: true, memberDeadlineHours: 48 };
      const quote = quoteRefund(
        context({ policy, paidAt: tenDaysAgo, sessionStartsAt: hoursFromNow(72) }),
      );
      expect(quote).toMatchObject({ eligible: true, basis: 'organizer_policy' });
    });

    it('prazo de membro mais curto que o normal não piora a regra', () => {
      const policy = {
        ...BASE_POLICY,
        deadlineHours: 24,
        memberOrder: true,
        memberDeadlineHours: 24 * 7,
      };
      const quote = quoteRefund(
        context({ policy, paidAt: tenDaysAgo, sessionStartsAt: hoursFromNow(30) }),
      );
      expect(quote.eligible).toBe(true);
    });

    it('arrependimento legal continua avaliado primeiro', () => {
      const quote = quoteRefund(
        context({ policy: { ...BASE_POLICY, memberOrder: true, memberDeadlineHours: 24 } }),
      );
      expect(quote).toMatchObject({ eligible: true, basis: 'legal_withdrawal' });
    });
  });
});
