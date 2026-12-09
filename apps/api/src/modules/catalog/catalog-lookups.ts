import { eventSessions, events, lots, salesWindows, ticketTypes } from '@meurole/db';
import { and, eq } from 'drizzle-orm';
import type { DbTransaction } from '../../platform/db/db.service.js';
import { notFound, unprocessable } from '../../platform/errors/domain-error.js';
import type { EventRow, LotRow, SalesWindowRow, SessionRow, TicketTypeRow } from './event-tree.js';

// Leituras administrativas sempre filtram pela empresa: eventos publicados de outras empresas
// também são visíveis pela política de leitura pública do RLS.

export async function findEvent(
  transaction: DbTransaction,
  organizationId: string,
  eventId: string,
): Promise<EventRow> {
  const [event] = await transaction
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organizationId, organizationId)));
  if (!event) throw notFound('event_not_found', 'Evento não encontrado.');
  return event;
}

export function assertEventEditable(event: EventRow): void {
  if (event.status === 'canceled') {
    throw unprocessable('event_canceled', 'Evento cancelado não pode ser alterado.');
  }
}

export async function findEditableEvent(
  transaction: DbTransaction,
  organizationId: string,
  eventId: string,
): Promise<EventRow> {
  const event = await findEvent(transaction, organizationId, eventId);
  assertEventEditable(event);
  return event;
}

export async function findSession(
  transaction: DbTransaction,
  organizationId: string,
  sessionId: string,
): Promise<SessionRow> {
  const [session] = await transaction
    .select()
    .from(eventSessions)
    .where(and(eq(eventSessions.id, sessionId), eq(eventSessions.organizationId, organizationId)));
  if (!session) throw notFound('session_not_found', 'Sessão não encontrada.');
  return session;
}

export async function findTicketType(
  transaction: DbTransaction,
  organizationId: string,
  ticketTypeId: string,
): Promise<TicketTypeRow> {
  const [ticketType] = await transaction
    .select()
    .from(ticketTypes)
    .where(and(eq(ticketTypes.id, ticketTypeId), eq(ticketTypes.organizationId, organizationId)));
  if (!ticketType) throw notFound('ticket_type_not_found', 'Tipo de ingresso não encontrado.');
  return ticketType;
}

export async function findLot(
  transaction: DbTransaction,
  organizationId: string,
  lotId: string,
): Promise<LotRow> {
  const [lot] = await transaction
    .select()
    .from(lots)
    .where(and(eq(lots.id, lotId), eq(lots.organizationId, organizationId)));
  if (!lot) throw notFound('lot_not_found', 'Lote não encontrado.');
  return lot;
}

export async function findSalesWindow(
  transaction: DbTransaction,
  organizationId: string,
  salesWindowId: string,
): Promise<SalesWindowRow> {
  const [salesWindow] = await transaction
    .select()
    .from(salesWindows)
    .where(
      and(eq(salesWindows.id, salesWindowId), eq(salesWindows.organizationId, organizationId)),
    );
  if (!salesWindow) throw notFound('sales_window_not_found', 'Janela de venda não encontrada.');
  return salesWindow;
}
