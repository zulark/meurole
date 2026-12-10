import { expect } from 'vitest';
import type { TestApp, TestUser } from './test-app.js';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

export function createApi(testApp: TestApp) {
  const request = (
    user: TestUser | undefined,
    method: HttpMethod,
    url: string,
    payload?: object,
    headers: Record<string, string> = {},
  ) =>
    testApp.app.inject({
      method,
      url,
      headers: { ...user?.authorization, ...headers },
      payload,
    });

  const expectStatus = async (responsePromise: ReturnType<typeof request>, status: number) => {
    const response = await responsePromise;
    expect(response.statusCode, response.body).toBe(status);
    return response.statusCode === 204 ? undefined : response.json();
  };

  return { request, expectStatus };
}

export interface PublishedEventOptions {
  title?: string;
  lots?: { name: string; priceCents: number; quantity: number }[];
  event?: Record<string, unknown>;
  session?: Record<string, unknown>;
  ticketType?: Record<string, unknown>;
  salesWindow?: Record<string, unknown>;
}

export interface PublishedEvent {
  organizationId: string;
  eventId: string;
  sessionId: string;
  ticketTypeId: string;
  lotIds: string[];
  salesWindowId: string;
}

export function createCatalogFixtures(testApp: TestApp) {
  const { request, expectStatus } = createApi(testApp);

  const createOrganization = async (owner: TestUser): Promise<string> => {
    const organization = await expectStatus(
      request(owner, 'POST', '/v1/organizations', {
        name: 'Casa de Shows',
        document: '11.222.333/0001-81',
      }),
      201,
    );
    return organization.id;
  };

  const createDraftEvent = (
    owner: TestUser,
    organizationId: string,
    title: string,
    extra: Record<string, unknown> = {},
  ) =>
    expectStatus(
      request(owner, 'POST', `/v1/organizations/${organizationId}/events`, {
        title,
        venueName: 'Arena Central',
        city: 'Curitiba',
        state: 'pr',
        category: 'show',
        ...extra,
      }),
      201,
    );

  const createPublishedEvent = async (
    owner: TestUser,
    options: PublishedEventOptions = {},
  ): Promise<PublishedEvent> => {
    const organizationId = await createOrganization(owner);
    const base = `/v1/organizations/${organizationId}`;
    const event = await createDraftEvent(
      owner,
      organizationId,
      options.title ?? 'Festival de Inverno',
      options.event,
    );
    const session = await expectStatus(
      request(owner, 'POST', `${base}/events/${event.id}/sessions`, {
        startsAt: daysFromNow(30),
        endsAt: daysFromNow(30.25),
        ...options.session,
      }),
      201,
    );
    const ticketType = await expectStatus(
      request(owner, 'POST', `${base}/sessions/${session.id}/ticket-types`, {
        name: 'Pista',
        ...options.ticketType,
      }),
      201,
    );
    const lotIds: string[] = [];
    for (const lot of options.lots ?? [
      { name: '1º lote', priceCents: 10_000, quantity: 100 },
      { name: '2º lote', priceCents: 15_000, quantity: 200 },
    ]) {
      const created = await expectStatus(
        request(owner, 'POST', `${base}/ticket-types/${ticketType.id}/lots`, lot),
        201,
      );
      lotIds.push(created.id);
    }
    const salesWindow = await expectStatus(
      request(owner, 'POST', `${base}/sessions/${session.id}/sales-windows`, {
        kind: 'public',
        name: 'Venda geral',
        startsAt: daysFromNow(-1),
        endsAt: daysFromNow(29),
        ticketTypeIds: [ticketType.id],
        ...options.salesWindow,
      }),
      201,
    );
    await expectStatus(request(owner, 'POST', `${base}/events/${event.id}/publish`), 201);

    return {
      organizationId,
      eventId: event.id,
      sessionId: session.id,
      ticketTypeId: ticketType.id,
      lotIds,
      salesWindowId: salesWindow.id,
    };
  };

  return { createOrganization, createDraftEvent, createPublishedEvent };
}
