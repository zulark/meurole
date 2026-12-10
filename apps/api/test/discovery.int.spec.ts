import { randomUUID } from 'node:crypto';
import { createApi, createCatalogFixtures } from './support/fixtures.js';
import { createPurchaseHelpers } from './support/purchases.js';
import { createTestApp, type TestApp } from './support/test-app.js';

let testApp: TestApp;
let api: ReturnType<typeof createApi>;

beforeAll(async () => {
  testApp = await createTestApp();
  api = createApi(testApp);
});

afterAll(async () => {
  await testApp?.close();
});

const { createBuyer, organizer, buyAndPay } = createPurchaseHelpers(() => testApp);
const uniqueCity = () => `Cidade ${randomUUID().slice(0, 8)}`;
const PNG_BYTES = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);

describe('descoberta de eventos', () => {
  it('lista cidades com eventos à venda e filtra por cidade e categoria', async () => {
    const city = uniqueCity();
    const { published: show } = await organizer({ event: { city, category: 'show' } });
    await organizer({ event: { city, category: 'teatro' } });

    const cities = await api.expectStatus(api.request(undefined, 'GET', '/v1/catalog/cities'), 200);
    expect(cities).toContainEqual({ city, state: 'PR', eventCount: 2 });

    const page = await api.expectStatus(
      api.request(
        undefined,
        'GET',
        `/v1/catalog/events?city=${encodeURIComponent(city.toUpperCase())}&category=show`,
      ),
      200,
    );
    expect(page.items.map((event: { id: string }) => event.id)).toEqual([show.eventId]);
  });

  it('abre o evento pelo slug e mostra o perfil da produtora', async () => {
    const city = uniqueCity();
    const { owner, published } = await organizer({
      event: { city, serviceFeeBasisPoints: 1000, houseRules: 'Entrada até 23h.' },
    });
    // PATCH parcial: muda só as normas e mantém a taxa que não foi enviada.
    await api.expectStatus(
      api.request(
        owner,
        'PATCH',
        `/v1/organizations/${published.organizationId}/events/${published.eventId}`,
        { houseRules: 'Entrada até 23h.\nProibido entrar de chinelo.' },
      ),
      200,
    );
    await api.expectStatus(
      api.request(owner, 'PATCH', `/v1/organizations/${published.organizationId}`, {
        instagramHandle: 'https://www.instagram.com/casa.de_shows/',
      }),
      200,
    );
    const byId = await api.expectStatus(
      api.request(undefined, 'GET', `/v1/catalog/events/${published.eventId}`),
      200,
    );
    expect(byId.slug).toMatch(/^[a-z0-9-]+$/);
    expect(byId.sessions[0].queueMode).toBe('off');
    expect(byId.houseRules).toBe('Entrada até 23h.\nProibido entrar de chinelo.');
    expect(byId.serviceFeeBasisPoints).toBe(1000);

    const bySlug = await api.expectStatus(
      api.request(undefined, 'GET', `/v1/catalog/events/${byId.slug}`),
      200,
    );
    expect(bySlug.id).toBe(published.eventId);

    const profile = await api.expectStatus(
      api.request(undefined, 'GET', `/v1/catalog/organizers/${byId.organizationSlug}`),
      200,
    );
    expect(profile).toMatchObject({
      name: byId.organizationName,
      instagramHandle: 'casa.de_shows',
      upcomingEventCount: 1,
    });
    expect(profile.events.map((event: { id: string }) => event.id)).toEqual([published.eventId]);

    await api.expectStatus(api.request(undefined, 'GET', '/v1/catalog/events/nao-existe-123'), 404);
    await api.expectStatus(
      api.request(undefined, 'GET', '/v1/catalog/events/Slug%20Invalido'),
      400,
    );
    await api.expectStatus(api.request(undefined, 'GET', '/v1/catalog/organizers/nao-existe'), 404);
  });

  it('linha do tempo conta eventos por dia no fuso do evento', async () => {
    const city = uniqueCity();
    const startsAt = new Date(Date.now() + 10 * 86_400_000);
    startsAt.setUTCHours(23, 30, 0, 0);
    await organizer({
      event: { city },
      session: { startsAt: startsAt.toISOString(), endsAt: undefined },
      salesWindow: { endsAt: new Date(startsAt.getTime() - 3_600_000).toISOString() },
    });

    const days = await api.expectStatus(
      api.request(undefined, 'GET', `/v1/catalog/days?city=${encodeURIComponent(city)}`),
      200,
    );
    // 23h30 UTC ainda é o mesmo dia em São Paulo (20h30).
    const localDate = startsAt.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    expect(days).toEqual([{ date: localDate, eventCount: 1 }]);
  });

  it('ordena por mais vendidos e marca evento esgotado', async () => {
    const city = uniqueCity();
    const { published: quiet } = await organizer({ event: { city } });
    const { published: popular } = await organizer({
      event: { city },
      lots: [{ name: 'Único', priceCents: 5_000, quantity: 1 }],
    });
    await buyAndPay(await createBuyer(), popular);

    const page = await api.expectStatus(
      api.request(
        undefined,
        'GET',
        `/v1/catalog/events?city=${encodeURIComponent(city)}&sort=popular`,
      ),
      200,
    );
    expect(page.items.map((event: { id: string }) => event.id)).toEqual([
      popular.eventId,
      quiet.eventId,
    ]);
    expect(page.items.map((event: { soldOut: boolean }) => event.soldOut)).toEqual([true, false]);
  });

  it('detalhe público traz taxa e política de reembolso', async () => {
    const { published } = await organizer({
      event: { serviceFeeBasisPoints: 1_000, refundDeadlineHours: 72 },
    });
    const detail = await api.expectStatus(
      api.request(undefined, 'GET', `/v1/catalog/events/${published.eventId}`),
      200,
    );
    expect(detail).toMatchObject({
      serviceFeeBasisPoints: 1_000,
      refundDeadlineHours: 72,
      soldOut: false,
    });
  });
});

describe('favoritos e sugestões', () => {
  it('salva, lista e remove favoritos; rascunho e anônimo não podem', async () => {
    const { published } = await organizer();
    const buyer = await testApp.createUser('fa');

    await api.expectStatus(api.request(buyer, 'PUT', `/v1/me/favorites/${published.eventId}`), 204);
    await api.expectStatus(api.request(buyer, 'PUT', `/v1/me/favorites/${published.eventId}`), 204);
    const favorites = await api.expectStatus(api.request(buyer, 'GET', '/v1/me/favorites'), 200);
    expect(favorites.map((event: { id: string }) => event.id)).toEqual([published.eventId]);

    const other = await testApp.createUser('outro');
    expect(await api.expectStatus(api.request(other, 'GET', '/v1/me/favorites'), 200)).toEqual([]);

    await api.expectStatus(
      api.request(buyer, 'DELETE', `/v1/me/favorites/${published.eventId}`),
      204,
    );
    expect(await api.expectStatus(api.request(buyer, 'GET', '/v1/me/favorites'), 200)).toEqual([]);

    const owner = await testApp.createUser('dono');
    const fixtures = createCatalogFixtures(testApp);
    const draft = await fixtures.createDraftEvent(
      owner,
      await fixtures.createOrganization(owner),
      'Rascunho',
    );
    await api.expectStatus(api.request(buyer, 'PUT', `/v1/me/favorites/${draft.id}`), 404);
    await api.expectStatus(
      api.request(undefined, 'PUT', `/v1/me/favorites/${published.eventId}`),
      401,
    );
  });

  it('sugere primeiro a categoria que a pessoa salvou, sem repetir o que ela já salvou', async () => {
    const city = uniqueCity();
    const { published: savedShow } = await organizer({ event: { city, category: 'show' } });
    const { published: otherShow } = await organizer({ event: { city, category: 'show' } });
    const { published: play } = await organizer({ event: { city, category: 'teatro' } });
    const buyer = await testApp.createUser('fan');
    await api.expectStatus(api.request(buyer, 'PUT', `/v1/me/favorites/${savedShow.eventId}`), 204);

    const suggestions = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/me/suggestions?city=${encodeURIComponent(city)}`),
      200,
    );
    expect(suggestions.map((event: { id: string }) => event.id)).toEqual([
      otherShow.eventId,
      play.eventId,
    ]);
  });
});

describe('flier do evento', () => {
  it('aceita só imagem de verdade e apaga a anterior ao trocar', async () => {
    const { owner, published } = await organizer();
    const url = `/v1/organizations/${published.organizationId}/events/${published.eventId}/cover`;
    const upload = (bytes: Buffer, contentType: string, user = owner) =>
      testApp.app.inject({
        method: 'PUT',
        url,
        headers: { ...user.authorization, 'content-type': contentType },
        payload: bytes,
      });

    const fake = await upload(Buffer.from('<svg onload="alert(1)"/>'), 'image/png');
    expect(fake.statusCode, fake.body).toBe(422);
    expect(fake.json().code).toBe('invalid_image');

    const first = await upload(PNG_BYTES, 'image/png');
    expect(first.statusCode, first.body).toBe(200);
    const firstUrl = first.json().coverImageUrl as string;
    expect(firstUrl).toMatch(
      new RegExp(`/${published.organizationId}/${published.eventId}/[\\w-]+\\.png$`),
    );

    const second = await upload(PNG_BYTES, 'image/jpeg');
    expect(second.statusCode).toBe(200);
    expect(testApp.imageStorage.removed).toContain(
      firstUrl.replace('https://storage.test/event-covers/', ''),
    );

    const detail = await api.expectStatus(
      api.request(undefined, 'GET', `/v1/catalog/events/${published.eventId}`),
      200,
    );
    expect(detail.coverImageUrl).toBe(second.json().coverImageUrl);

    const stranger = await testApp.createUser('intruso');
    expect((await upload(PNG_BYTES, 'image/png', stranger)).statusCode).toBe(404);
    expect((await upload(Buffer.alloc(6 * 1024 * 1024, 1), 'image/png')).statusCode).toBe(413);
  });

  it('banner é independente do flier e aparece no catálogo', async () => {
    const city = uniqueCity();
    const { owner, published } = await organizer({ event: { city } });
    const base = `/v1/organizations/${published.organizationId}/events/${published.eventId}`;
    const put = (path: string) =>
      testApp.app.inject({
        method: 'PUT',
        url: `${base}/${path}`,
        headers: { ...owner.authorization, 'content-type': 'image/png' },
        payload: PNG_BYTES,
      });

    const cover = await put('cover');
    const banner = await put('banner');
    expect(banner.statusCode, banner.body).toBe(200);
    const bannerUrl = banner.json().bannerImageUrl as string;
    expect(bannerUrl).toMatch(/.png$/);
    expect(banner.json().coverImageUrl).toBe(cover.json().coverImageUrl);

    const listing = await api.expectStatus(
      api.request(undefined, 'GET', `/v1/catalog/events?city=${encodeURIComponent(city)}`),
      200,
    );
    const summary = listing.items.find((item: { id: string }) => item.id === published.eventId);
    expect(summary?.bannerImageUrl).toBe(bannerUrl);

    const removed = await testApp.app.inject({
      method: 'DELETE',
      url: `${base}/banner`,
      headers: owner.authorization,
    });
    expect(removed.statusCode, removed.body).toBe(200);
    expect(removed.json().bannerImageUrl).toBeNull();
    expect(removed.json().coverImageUrl).toBe(cover.json().coverImageUrl);
    expect(testApp.imageStorage.removed).toContain(
      bannerUrl.replace('https://storage.test/event-covers/', ''),
    );
  });
});
