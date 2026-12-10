import 'server-only';
import type { SessionDto } from '@meurole/contracts';
import { request, type getApi } from '@/lib/api';

type Api = Awaited<ReturnType<typeof getApi>>;

export interface TicketTypeWithLotInput {
  ticketTypeName: string;
  maxPerOrder: number;
  halfPriceEnabled: boolean;
  lotName: string;
  priceCents: number;
  quantity: number;
  // Janela que vende o tipo; sem ela, entra na venda geral. Usado para a cota da pré-venda Rolezeiro.
  salesWindowId?: string;
}

// Tipo de ingresso + primeiro lote, ainda fora de qualquer janela de venda.
export async function createTicketTypeAndLot(
  api: Api,
  organizationId: string,
  sessionId: string,
  input: Omit<TicketTypeWithLotInput, 'salesWindowId'>,
) {
  const ticketType = await request(
    api.POST('/v1/organizations/{organizationId}/sessions/{sessionId}/ticket-types', {
      params: { path: { organizationId, sessionId } },
      body: {
        name: input.ticketTypeName,
        maxPerOrder: input.maxPerOrder,
        halfPriceEnabled: input.halfPriceEnabled,
      },
    }),
  );

  await request(
    api.POST('/v1/organizations/{organizationId}/ticket-types/{ticketTypeId}/lots', {
      params: { path: { organizationId, ticketTypeId: ticketType.id } },
      body: {
        name: input.lotName,
        priceCents: input.priceCents,
        quantity: input.quantity,
        ...(input.halfPriceEnabled ? { halfPriceCents: Math.round(input.priceCents / 2) } : {}),
      },
    }),
  );
  return ticketType;
}

// Tipo de ingresso + primeiro lote + entrada na venda geral da sessão, como o comprador espera ver.
export async function createTicketTypeWithLot(
  api: Api,
  organizationId: string,
  session: Pick<SessionDto, 'id' | 'startsAt' | 'salesWindows'>,
  input: TicketTypeWithLotInput,
) {
  const ticketType = await createTicketTypeAndLot(api, organizationId, session.id, input);
  const targetWindow = input.salesWindowId
    ? session.salesWindows.find((salesWindow) => salesWindow.id === input.salesWindowId)
    : session.salesWindows.find((salesWindow) => salesWindow.kind === 'public');
  if (targetWindow) {
    await request(
      api.PATCH('/v1/organizations/{organizationId}/sales-windows/{salesWindowId}', {
        params: { path: { organizationId, salesWindowId: targetWindow.id } },
        body: { ticketTypeIds: [...targetWindow.ticketTypeIds, ticketType.id] },
      }),
    );
  } else {
    await request(
      api.POST('/v1/organizations/{organizationId}/sessions/{sessionId}/sales-windows', {
        params: { path: { organizationId, sessionId: session.id } },
        body: {
          kind: 'public',
          name: 'Venda geral',
          startsAt: new Date().toISOString(),
          endsAt: session.startsAt,
          ticketTypeIds: [ticketType.id],
        },
      }),
    );
  }
  return ticketType;
}
