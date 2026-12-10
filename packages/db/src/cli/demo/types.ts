export type DemoCategory =
  | 'show'
  | 'festa'
  | 'festival'
  | 'teatro'
  | 'stand_up'
  | 'esporte'
  | 'gastronomia'
  | 'infantil'
  | 'congresso'
  | 'outros';

export interface DemoLot {
  name: string;
  priceCents: number;
  quantity: number;
  // Fração já vendida (0 a 1); 1 = lote esgotado.
  soldRatio: number;
}

export interface DemoTicketType {
  name: string;
  description?: string;
  halfPrice?: boolean;
  maxPerOrder?: number;
  lots: DemoLot[];
}

export interface DemoVenue {
  name: string;
  address: string;
  city: string;
  state: string;
}

export interface DemoSession {
  dayOffset: number;
  time: string;
  durationHours: number;
}

export interface DemoEvent {
  key: string;
  organization: string;
  title: string;
  tagline: string;
  description: string;
  category: DemoCategory;
  venue: DemoVenue;
  sessions: DemoSession[];
  minimumAge?: number;
  nominal?: boolean;
  maxTicketsPerCpf?: number;
  serviceFeeBasisPoints?: number;
  refundDeadlineHours?: number | null;
  // Fila virtual em todas as sessões (eventos grandes, com procura alta).
  queueMode?: 'off' | 'always';
  ticketTypes: DemoTicketType[];
}
