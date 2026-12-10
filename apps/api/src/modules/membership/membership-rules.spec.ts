import { membershipTransitionEvents } from './membership-events.service.js';
import { membershipMonthOf } from './membership-lookup.js';

describe('membershipTransitionEvents', () => {
  it('assinatura nova ativa gera MembershipActivated', () => {
    expect(membershipTransitionEvents(null, 'active')).toEqual(['MembershipActivated']);
    expect(membershipTransitionEvents('incomplete', 'active')).toEqual(['MembershipActivated']);
  });

  it('nova tentativa de cobrança não é nova ativação', () => {
    expect(membershipTransitionEvents('active', 'past_due')).toEqual([]);
    expect(membershipTransitionEvents('past_due', 'active')).toEqual([]);
  });

  it('fim da assinatura gera MembershipCanceled uma vez só', () => {
    expect(membershipTransitionEvents('active', 'canceled')).toEqual(['MembershipCanceled']);
    expect(membershipTransitionEvents('canceled', 'canceled')).toEqual([]);
    expect(membershipTransitionEvents('expired', 'canceled')).toEqual([]);
  });

  it('assinatura que já nasce cancelada não gera evento', () => {
    expect(membershipTransitionEvents(null, 'canceled')).toEqual([]);
    expect(membershipTransitionEvents(null, 'incomplete')).toEqual([]);
  });

  it('assinatura expirada pelo job e renovada depois volta a ser ativação', () => {
    expect(membershipTransitionEvents('expired', 'active')).toEqual(['MembershipActivated']);
  });
});

describe('membershipMonthOf', () => {
  it('usa o fuso de São Paulo', () => {
    expect(membershipMonthOf(new Date('2027-03-01T02:00:00Z'))).toBe('2027-02');
    expect(membershipMonthOf(new Date('2027-03-01T03:00:00Z'))).toBe('2027-03');
  });
});
