import type { LotDto } from '@meurole/contracts';
import { createTestApp, type TestApp, type TestUser } from './support/test-app.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp?.close();
});

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

async function request(
  user: TestUser | undefined,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
) {
  return testApp.app.inject({ method, url, headers: user?.authorization, payload });
}

async function expectStatus(responsePromise: ReturnType<typeof request>, status: number) {
  const response = await responsePromise;
  expect(response.statusCode, response.body).toBe(status);
  return response.statusCode === 204 ? undefined : response.json();
}

interface PublishedEvent {
  organizationId: string;
  eventId: string;
  sessionId: string;
  ticketTypeId: string;
  firstLotId: string;
  secondLotId: string;
  salesWindowId: string;
}

async function createOrganization(owner: TestUser): Promise<string> {
  const organization = await expectStatus(
    request(owner, 'POST', '/v1/organizations', { name: 'Casa de Shows' }),
    201,
  );
  return organization.id;
}

async function createDraftEvent(owner: TestUser, organizationId: string, title: string) {
  return expectStatus(
    request(owner, 'POST', `/v1/organizations/${organizationId}/events`, {
      title,
      venueName: 'Arena Central',
      city: 'Curitiba',
      state: 'pr',
      category: 'show',
    }),
    201,
  );
}

async function createPublishedEvent(
  owner: TestUser,
  title = 'Festival de Inverno',
): Promise<PublishedEvent> {
  const organizationId = await createOrganization(owner);
  const base = `/v1/organizations/${organizationId}`;
  const event = await createDraftEvent(owner, organizationId, title);
  const session = await expectStatus(
    request(owner, 'POST', `${base}/events/${event.id}/sessions`, {
      startsAt: daysFromNow(30),
      endsAt: daysFromNow(30.25),
    }),
    201,
  );
  const ticketType = await expectStatus(
    request(owner, 'POST', `${base}/sessions/${session.id}/ticket-types`, { name: 'Pista' }),
    201,
  );
  const firstLot = await expectStatus(
    request(owner, 'POST', `${base}/ticket-types/${ticketType.id}/lots`, {
      name: '1º lote',
      priceCents: 10_000,
      quantity: 100,
    }),
    201,
  );
  const secondLot = await expectStatus(
    request(owner, 'POST', `${base}/ticket-types/${ticketType.id}/lots`, {
      name: '2º lote',
      priceCents: 15_000,
      quantity: 200,
    }),
    201,
  );
  const salesWindow = await expectStatus(
    request(owner, 'POST', `${base}/sessions/${session.id}/sales-windows`, {
      kind: 'public',
      name: 'Venda geral',
      startsAt: daysFromNow(-1),
      endsAt: daysFromNow(29),
      ticketTypeIds: [ticketType.id],
    }),
    201,
  );
  await expectStatus(request(owner, 'POST', `${base}/events/${event.id}/publish`), 201);

  return {
    organizationId,
    eventId: event.id,
    sessionId: session.id,
    ticketTypeId: ticketType.id,
    firstLotId: firstLot.id,
    secondLotId: secondLot.id,
    salesWindowId: salesWindow.id,
  };
}

describe('catálogo da empresa', () => {
  it('evento nasce rascunho e normaliza a UF', async () => {
    const owner = await testApp.createUser('owner');
    const organizationId = await createOrganization(owner);
    const event = await createDraftEvent(owner, organizationId, 'Noite do Rock');
    expect(event).toMatchObject({ status: 'draft', state: 'PR', sessions: [] });
    expect(event.slug).toMatch(/^noite-do-rock-/);
  });

  it('publicar sem estrutura → 422 com a lista do que falta', async () => {
    const owner = await testApp.createUser('owner');
    const organizationId = await createOrganization(owner);
    const event = await createDraftEvent(owner, organizationId, 'Incompleto');
    const error = await expectStatus(
      request(owner, 'POST', `/v1/organizations/${organizationId}/events/${event.id}/publish`),
      422,
    );
    expect(error.code).toBe('event_not_ready');
    expect(error.details.problems).toContain('Cadastre ao menos uma sessão futura.');
  });

  it('monta sessão → tipo → lotes em sequência, com meia automática', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    const detail = await expectStatus(
      request(
        owner,
        'GET',
        `/v1/organizations/${published.organizationId}/events/${published.eventId}`,
      ),
      200,
    );
    expect(detail.status).toBe('published');
    const [ticketType] = detail.sessions[0].ticketTypes;
    expect(
      ticketType.lots.map((lot: LotDto) => [lot.sequence, lot.priceCents, lot.halfPriceCents]),
    ).toEqual([
      [1, 10_000, 5_000],
      [2, 15_000, 7_500],
    ]);
    expect(detail.sessions[0].salesWindows[0].ticketTypeIds).toEqual([published.ticketTypeId]);
  });

  it('não reduz a quantidade do lote abaixo do vendido + reservado', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    await testApp.adminSql`update app.lots set sold = 40, held = 10 where id = ${published.firstLotId}`;

    const lotUrl = `/v1/organizations/${published.organizationId}/lots/${published.firstLotId}`;
    const error = await expectStatus(request(owner, 'PATCH', lotUrl, { quantity: 49 }), 422);
    expect(error.code).toBe('lot_quantity_below_sold');
    const lot = await expectStatus(request(owner, 'PATCH', lotUrl, { quantity: 50 }), 200);
    expect(lot.quantity).toBe(50);

    await expectStatus(request(owner, 'DELETE', lotUrl), 409);
  });

  it('janela de venda só aceita tipos da própria sessão', async () => {
    const owner = await testApp.createUser('owner');
    const first = await createPublishedEvent(owner, 'Evento A');
    const base = `/v1/organizations/${first.organizationId}`;
    const otherSession = await expectStatus(
      request(owner, 'POST', `${base}/events/${first.eventId}/sessions`, {
        startsAt: daysFromNow(40),
      }),
      201,
    );
    const error = await expectStatus(
      request(owner, 'POST', `${base}/sessions/${otherSession.id}/sales-windows`, {
        kind: 'public',
        name: 'Errada',
        startsAt: daysFromNow(1),
        endsAt: daysFromNow(2),
        ticketTypeIds: [first.ticketTypeId],
      }),
      422,
    );
    expect(error.code).toBe('invalid_ticket_types');
  });

  it('pré-venda por código e por lista guarda só hashes', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    const base = `/v1/organizations/${published.organizationId}`;
    const codeWindow = await expectStatus(
      request(owner, 'POST', `${base}/sessions/${published.sessionId}/sales-windows`, {
        kind: 'code',
        name: 'Pré-venda fã-clube',
        startsAt: daysFromNow(-2),
        endsAt: daysFromNow(1),
        ticketTypeIds: [published.ticketTypeId],
        maxTicketsPerUser: 2,
      }),
      201,
    );
    const withCodes = await expectStatus(
      request(owner, 'POST', `${base}/sales-windows/${codeWindow.id}/access-codes`, {
        codes: [
          { code: 'FANCLUB2027', maxUses: 500 },
          { code: 'fanclub2027 ', maxUses: 500 },
        ],
      }),
      201,
    );
    expect(withCodes.accessCodeCount).toBe(1);
    const [storedCode] = await testApp.adminSql`
      select code_hash from app.access_codes where sales_window_id = ${codeWindow.id}`;
    expect(storedCode!.code_hash).not.toContain('FANCLUB');

    const wrongKind = await expectStatus(
      request(owner, 'POST', `${base}/sales-windows/${codeWindow.id}/access-list`, {
        entries: [{ email: 'fa@example.com' }],
      }),
      422,
    );
    expect(wrongKind.code).toBe('wrong_sales_window_kind');

    const listWindow = await expectStatus(
      request(owner, 'POST', `${base}/sessions/${published.sessionId}/sales-windows`, {
        kind: 'list',
        name: 'Lista VIP',
        startsAt: daysFromNow(-2),
        endsAt: daysFromNow(1),
        ticketTypeIds: [published.ticketTypeId],
      }),
      201,
    );
    const withList = await expectStatus(
      request(owner, 'POST', `${base}/sales-windows/${listWindow.id}/access-list`, {
        entries: [
          { cpf: '529.982.247-25' },
          { email: 'VIP@example.com' },
          { email: 'vip@example.com' },
        ],
      }),
      201,
    );
    expect(withList.accessListCount).toBe(2);
  });

  it('evento cancelado não aceita mais alterações', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    const base = `/v1/organizations/${published.organizationId}`;
    const canceled = await expectStatus(
      request(owner, 'POST', `${base}/events/${published.eventId}/cancel`),
      201,
    );
    expect(canceled.status).toBe('canceled');
    const error = await expectStatus(
      request(owner, 'PATCH', `${base}/events/${published.eventId}`, { title: 'Volta' }),
      422,
    );
    expect(error.code).toBe('event_canceled');
  });

  it('isolamento entre empresas: IDs de outra empresa são 404', async () => {
    const ownerA = await testApp.createUser('owner-a');
    const ownerB = await testApp.createUser('owner-b');
    const eventOfA = await createPublishedEvent(ownerA);
    const organizationOfB = await createOrganization(ownerB);
    const base = `/v1/organizations/${organizationOfB}`;

    await expectStatus(request(ownerB, 'GET', `${base}/events/${eventOfA.eventId}`), 404);
    await expectStatus(
      request(ownerB, 'PATCH', `${base}/lots/${eventOfA.firstLotId}`, { quantity: 1 }),
      404,
    );
    await expectStatus(
      request(ownerB, 'POST', `${base}/sessions/${eventOfA.sessionId}/ticket-types`, {
        name: 'Invasor',
      }),
      404,
    );
    expect(await expectStatus(request(ownerB, 'GET', `${base}/events`), 200)).toEqual([]);
  });
});

describe('catálogo público', () => {
  it('lista eventos publicados sem token, com preço mínimo e próxima sessão', async () => {
    const owner = await testApp.createUser('owner');
    const title = `Show Público ${Date.now()}`;
    const published = await createPublishedEvent(owner, title);

    const page = await expectStatus(
      request(undefined, 'GET', `/v1/catalog/events?search=${encodeURIComponent(title)}`),
      200,
    );
    expect(page.total).toBe(1);
    expect(page.items[0]).toMatchObject({
      id: published.eventId,
      organizationName: 'Casa de Shows',
      minPriceCents: 10_000,
      city: 'Curitiba',
    });
    expect(page.items[0].nextSessionStartsAt).toBeTruthy();
  });

  it('não lista rascunhos nem permite ver o detalhe deles', async () => {
    const owner = await testApp.createUser('owner');
    const organizationId = await createOrganization(owner);
    const title = `Rascunho Secreto ${Date.now()}`;
    const draft = await createDraftEvent(owner, organizationId, title);

    const page = await expectStatus(
      request(undefined, 'GET', `/v1/catalog/events?search=${encodeURIComponent(title)}`),
      200,
    );
    expect(page.total).toBe(0);
    await expectStatus(request(undefined, 'GET', `/v1/catalog/events/${draft.id}`), 404);
  });

  it('detalhe mostra o lote vigente e vira o lote quando o primeiro esgota', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    const detailUrl = `/v1/catalog/events/${published.eventId}`;

    const before = await expectStatus(request(undefined, 'GET', detailUrl), 200);
    const ticketTypeBefore = before.sessions[0].ticketTypes[0];
    expect(ticketTypeBefore.currentLot).toMatchObject({
      id: published.firstLotId,
      priceCents: 10_000,
    });
    expect(ticketTypeBefore.availability).toBe('available');
    expect(ticketTypeBefore).not.toHaveProperty('lots');

    await testApp.adminSql`update app.lots set sold = 100 where id = ${published.firstLotId}`;
    const after = await expectStatus(request(undefined, 'GET', detailUrl), 200);
    expect(after.sessions[0].ticketTypes[0].currentLot).toMatchObject({
      id: published.secondLotId,
      priceCents: 15_000,
    });
    expect(after.minPriceCents).toBe(15_000);

    await testApp.adminSql`update app.lots set sold = 200 where id = ${published.secondLotId}`;
    const soldOut = await expectStatus(request(undefined, 'GET', detailUrl), 200);
    expect(soldOut.sessions[0].ticketTypes[0]).toMatchObject({
      currentLot: null,
      availability: 'sold_out',
    });
  });

  it('tipos ocultos não aparecem no público', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    await expectStatus(
      request(
        owner,
        'PATCH',
        `/v1/organizations/${published.organizationId}/ticket-types/${published.ticketTypeId}`,
        {
          status: 'hidden',
        },
      ),
      200,
    );
    const detail = await expectStatus(
      request(undefined, 'GET', `/v1/catalog/events/${published.eventId}`),
      200,
    );
    expect(detail.sessions[0].ticketTypes).toEqual([]);
  });
});
