import type { LotDto } from '@meurole/contracts';
import type { Redis } from 'ioredis';
import { memberShareKey } from '../src/modules/catalog/sessions.service.js';
import { REDIS } from '../src/platform/redis/redis.module.js';
import { createApi, createCatalogFixtures, daysFromNow } from './support/fixtures.js';
import { createTestApp, type TestApp, type TestUser } from './support/test-app.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp?.close();
});

let api: ReturnType<typeof createApi>;
let fixtures: ReturnType<typeof createCatalogFixtures>;

beforeAll(() => {
  api = createApi(testApp);
  fixtures = createCatalogFixtures(testApp);
});

const request = (...args: Parameters<typeof api.request>) => api.request(...args);
const expectStatus = (...args: Parameters<typeof api.expectStatus>) => api.expectStatus(...args);
const createOrganization = (owner: TestUser) => fixtures.createOrganization(owner);
const createDraftEvent = (owner: TestUser, organizationId: string, title: string) =>
  fixtures.createDraftEvent(owner, organizationId, title);

async function createPublishedEvent(owner: TestUser, title = 'Festival de Inverno') {
  const published = await fixtures.createPublishedEvent(owner, { title });
  return { ...published, firstLotId: published.lotIds[0]!, secondLotId: published.lotIds[1]! };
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

  it('pré-venda Rolezeiro: janela "members" sem códigos nem lista, visível no público', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    const base = `/v1/organizations/${published.organizationId}`;
    const membersWindow = await expectStatus(
      request(owner, 'POST', `${base}/sessions/${published.sessionId}/sales-windows`, {
        kind: 'members',
        name: 'Pré-venda Rolezeiro',
        startsAt: daysFromNow(1),
        endsAt: daysFromNow(3),
        ticketTypeIds: [published.ticketTypeId],
        maxTicketsPerUser: 2,
      }),
      201,
    );
    expect(membersWindow).toMatchObject({ kind: 'members', maxTicketsPerUser: 2 });

    const withCodes = await expectStatus(
      request(owner, 'POST', `${base}/sales-windows/${membersWindow.id}/access-codes`, {
        codes: [{ code: 'ROLEZEIRO', maxUses: 10 }],
      }),
      422,
    );
    expect(withCodes.code).toBe('wrong_sales_window_kind');
    const withList = await expectStatus(
      request(owner, 'POST', `${base}/sales-windows/${membersWindow.id}/access-list`, {
        entries: [{ email: 'membro@example.com' }],
      }),
      422,
    );
    expect(withList.code).toBe('wrong_sales_window_kind');

    // Aparece para todo mundo, como convite: quem compra é decidido no pedido.
    const detail = await expectStatus(
      request(undefined, 'GET', `/v1/catalog/events/${published.eventId}`),
      200,
    );
    expect(detail.sessions[0].salesWindows).toContainEqual(
      expect.objectContaining({ id: membersWindow.id, kind: 'members' }),
    );
  });

  it('fração da fila para membros: até 50%, gravada no Redis e exposta no público', async () => {
    const owner = await testApp.createUser('owner');
    const published = await createPublishedEvent(owner);
    const sessionUrl = `/v1/organizations/${published.organizationId}/sessions/${published.sessionId}`;
    const redis = testApp.app.get<Redis>(REDIS);
    await redis.del(memberShareKey(published.sessionId));

    await expectStatus(
      request(owner, 'PATCH', sessionUrl, { queueMemberShareBasisPoints: 5_001 }),
      400,
    );

    const untouched = await expectStatus(
      request(owner, 'PATCH', sessionUrl, { queueAdmitPerMinute: 1_200 }),
      200,
    );
    expect(untouched.queueMemberShareBasisPoints).toBe(0);
    expect(await redis.get(memberShareKey(published.sessionId))).toBeNull();

    const updated = await expectStatus(
      request(owner, 'PATCH', sessionUrl, { queueMemberShareBasisPoints: 2_000 }),
      200,
    );
    expect(updated).toMatchObject({
      queueMemberShareBasisPoints: 2_000,
      queueAdmitPerMinute: 1_200,
    });
    expect(await redis.get(memberShareKey(published.sessionId))).toBe('2000');

    const detail = await expectStatus(
      request(undefined, 'GET', `/v1/catalog/events/${published.eventId}`),
      200,
    );
    expect(detail.sessions[0].memberQueueShare).toBe(2_000);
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
