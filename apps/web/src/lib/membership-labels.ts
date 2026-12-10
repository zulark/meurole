import type { StatusLabel } from '@meurole/brand';
import type { MembershipBillingInterval, MyMembershipDto } from '@meurole/contracts';

export const billingIntervalLabels: Record<MembershipBillingInterval, string> = {
  month: 'mensal',
  year: 'anual',
};

// "10 de janeiro de 2027", no fuso da plataforma.
export function formatLongDate(isoDate: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(isoDate));
}

export function membershipStatusLabel(membership: MyMembershipDto): StatusLabel {
  if (membership.status === 'incomplete')
    return { label: 'Aguardando pagamento', tone: 'attention' };
  if (membership.status === 'past_due') return { label: 'Pagamento pendente', tone: 'attention' };
  if (!membership.current) return { label: 'Encerrada', tone: 'neutral' };
  if (membership.cancelAtPeriodEnd) return { label: 'Não renova', tone: 'neutral' };
  return { label: 'Ativa', tone: 'positive' };
}
