import { quoteRefund, type QuoteContext } from './refund-policy.js';

const now = new Date('2027-03-10T12:00:00Z');
const hoursFromNow = (hours: number) => new Date(now.getTime() + hours * 3_600_000);
const items = [
  { orderItemId: 'a', unitPriceCents: 10_000, feeCents: 1_000 },
  { orderItemId: 'b', unitPriceCents: 5_000, feeCents: 500 },
];

function context(overrides: Partial<QuoteContext> = {}): QuoteContext {
  return {
    policy: {
      deadlineHours: null,
      retentionBasisPoints: 0,
      feeRefundable: false,
      autoApprove: true,
    },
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
});
