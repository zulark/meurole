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
}

// Tipo de ingresso + primeiro lote + entrada na venda geral da sessão, como o comprador espera ver.
export async function createTicketTypeWithLot(
  api: Api,
  organizationId: string,
  session: Pick<SessionDto, 'id' | 'startsAt' | 'salesWindows'>,
  input: TicketTypeWithLotInput,
) {
  const ticketType = await request(
    api.POST('/v1/organizations/{organizationId}/sessions/{sessionId}/ticket-types', {
      params: { path: { organizationId, sessionId: session.id } },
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

  const publicWindow = session.salesWindows.find((salesWindow) => salesWindow.kind === 'public');
  if (publicWindow) {
    await request(
      api.PATCH('/v1/organizations/{organizationId}/sales-windows/{salesWindowId}', {
        params: { path: { organizationId, salesWindowId: publicWindow.id } },
        body: { ticketTypeIds: [...publicWindow.ticketTypeIds, ticketType.id] },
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
