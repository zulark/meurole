import { CheckInService } from '../src/modules/sales/check-in.service.js';
import { createApi } from './support/fixtures.js';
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

async function purchasedTicket() {
  const { owner, published } = await organizer();
  const buyer = await createBuyer();
  await buyAndPay(buyer, published);
  const [ticket] = await api.expectStatus(api.request(buyer, 'GET', '/v1/me/tickets'), 200);
  const { code } = await api.expectStatus(
    api.request(buyer, 'GET', `/v1/me/tickets/${ticket.id}/code`),
    200,
  );
  return { owner, published, buyer, ticket, code: code as string };
}

describe('portaria', () => {
  it('libera uma vez só; a segunda leitura avisa que já foi usado', async () => {
    const { owner, published, buyer, ticket, code } = await purchasedTicket();
    const url = `/v1/organizations/${published.organizationId}/check-ins`;

    const result = await api.expectStatus(
      api.request(owner, 'POST', url, { code, sessionId: published.sessionId }),
      200,
    );
    expect(result).toMatchObject({ ticketId: ticket.id, ticketTypeName: 'Pista' });

    const again = await api.request(owner, 'POST', url, { code });
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ code: 'ticket_already_used' });

    const mine = await api.expectStatus(
      api.request(buyer, 'GET', `/v1/me/tickets/${ticket.id}`),
      200,
    );
    expect(mine.status).toBe('used');
    const [row] =
      await testApp.adminSql`select checked_in_by from app.tickets where id = ${ticket.id}`;
    expect(row!.checked_in_by).toBe(owner.id);
  });

  it('duas portarias lendo ao mesmo tempo: só uma libera', async () => {
    const { owner, published, code } = await purchasedTicket();
    const url = `/v1/organizations/${published.organizationId}/check-ins`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () => api.request(owner, 'POST', url, { code })),
    );
    expect(results.map((response) => response.statusCode).sort()).toEqual([
      200, 409, 409, 409, 409,
    ]);
  });

  it('recusa QR adulterado, expirado, de outra sessão e de outra empresa', async () => {
    const { owner, published, code } = await purchasedTicket();
    const url = `/v1/organizations/${published.organizationId}/check-ins`;
    const errorCode = async (body: object, user = owner, target = url) =>
      (await api.request(user, 'POST', target, body)).json().code;

    const [version, ticketId, step, signature] = code.split('.');
    const tampered = `${version}.${ticketId}.${step}.${signature!.slice(0, -1)}${signature!.endsWith('A') ? 'B' : 'A'}`;
    expect(await errorCode({ code: tampered })).toBe('invalid_ticket_code');
    expect(await errorCode({ code: 'https://exemplo.com/qualquer-coisa' })).toBe(
      'invalid_ticket_code',
    );
    expect(await errorCode({ code, sessionId: '00000000-0000-4000-8000-000000000000' })).toBe(
      'ticket_wrong_session',
    );

    const checkIns = testApp.app.get(CheckInService);
    const access = { organizationId: published.organizationId, role: 'owner' as const };
    await expect(
      checkIns.checkIn(
        { id: owner.id, email: owner.email } as never,
        access as never,
        { code },
        Date.now() + 5 * 60_000,
      ),
    ).rejects.toMatchObject({ code: 'ticket_code_expired' });

    const otherCompany = await organizer();
    const otherUrl = `/v1/organizations/${otherCompany.published.organizationId}/check-ins`;
    expect(await errorCode({ code }, otherCompany.owner, otherUrl)).toBe('ticket_not_found');

    const buyer = await createBuyer('curioso');
    expect((await api.request(buyer, 'POST', url, { code })).statusCode).toBe(404);
  });
});
