// Textos de status: claros e sóbrios, sem gíria.
export type StatusTone = 'neutral' | 'positive' | 'attention' | 'critical';

export interface StatusLabel {
  label: string;
  tone: StatusTone;
}

export const eventStatusLabels: Record<string, StatusLabel> = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  published: { label: 'À venda', tone: 'positive' },
  canceled: { label: 'Cancelado', tone: 'critical' },
};

export const orderStatusLabels: Record<string, StatusLabel> = {
  awaiting_payment: { label: 'Aguardando pagamento', tone: 'attention' },
  paid: { label: 'Pago', tone: 'positive' },
  fulfilled: { label: 'Concluído', tone: 'positive' },
  expired: { label: 'Expirado', tone: 'neutral' },
  canceled: { label: 'Cancelado', tone: 'neutral' },
  late_paid: { label: 'Pago fora do prazo', tone: 'attention' },
  refunded: { label: 'Reembolsado', tone: 'neutral' },
  partially_refunded: { label: 'Reembolso parcial', tone: 'neutral' },
};

export const ticketStatusLabels: Record<string, StatusLabel> = {
  valid: { label: 'Válido', tone: 'positive' },
  used: { label: 'Utilizado', tone: 'neutral' },
  canceled: { label: 'Cancelado', tone: 'critical' },
};

export const refundStatusLabels: Record<string, StatusLabel> = {
  requested: { label: 'Em análise', tone: 'attention' },
  approved: { label: 'Aprovado', tone: 'positive' },
  processing: { label: 'Processando', tone: 'attention' },
  succeeded: { label: 'Reembolsado', tone: 'positive' },
  failed: { label: 'Falhou', tone: 'critical' },
  rejected: { label: 'Recusado', tone: 'critical' },
};

export const refundOriginLabels: Record<string, string> = {
  buyer: 'Pedido do comprador',
  event_canceled: 'Evento cancelado',
  late_payment: 'Pagamento fora do prazo',
  duplicate_payment: 'Pagamento duplicado',
};

export const refundBasisLabels: Record<string, string> = {
  legal_withdrawal: 'Direito de arrependimento (7 dias)',
  organizer_policy: 'Política do organizador',
  event_canceled: 'Evento cancelado',
  payment_issue: 'Problema no pagamento',
};

export const roleLabels: Record<string, string> = {
  owner: 'Proprietário',
  admin: 'Administrador',
  finance: 'Financeiro',
  operator: 'Operador',
};

export const availabilityLabels: Record<string, StatusLabel> = {
  available: { label: 'Disponível', tone: 'positive' },
  low: { label: 'Últimas unidades', tone: 'attention' },
  sold_out: { label: 'Esgotado', tone: 'neutral' },
  not_on_sale: { label: 'Fora de venda', tone: 'neutral' },
};

export function statusLabelOf(labels: Record<string, StatusLabel>, status: string): StatusLabel {
  return labels[status] ?? { label: status, tone: 'neutral' };
}

export const consentPurposeLabels: Record<string, string> = {
  terms_of_use: 'Termos de Uso',
  privacy_policy: 'Política de Privacidade',
  marketing: 'Novidades e ofertas',
};

export const consentSourceLabels: Record<string, string> = {
  web: 'Site',
  dashboard: 'Painel',
  mobile: 'App',
};

export const eventCategoryLabels: Record<string, string> = {
  show: 'Show',
  festa: 'Festa',
  festival: 'Festival',
  teatro: 'Teatro',
  stand_up: 'Stand-up',
  esporte: 'Esporte',
  gastronomia: 'Gastronomia',
  infantil: 'Infantil',
  congresso: 'Congresso',
  outros: 'Outros',
};

export function categoryLabel(category: string | null): string | null {
  if (!category) return null;
  return eventCategoryLabels[category] ?? category;
}
