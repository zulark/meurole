import { createApi } from './support/fixtures.js';
import { generateCpf } from './support/cpf.js';
import { createPurchaseHelpers } from './support/purchases.js';
import { createTestApp, type TestApp, type TestUser } from './support/test-app.js';

let testApp: TestApp;
let api: ReturnType<typeof createApi>;

beforeAll(async () => {
  testApp = await createTestApp();
  api = createApi(testApp);
});

afterAll(async () => {
  await testApp?.close();
});

const { createBuyer, orderRequest, organizer, buyAndPay } = createPurchaseHelpers(() => testApp);

function requestDeletion(user: TestUser, confirmEmail = user.email) {
  return api.request(user, 'POST', '/v1/me/deletion', { confirmEmail });
}

describe('aceite obrigatório na API', () => {
  it('sem aceite dos termos não cria empresa nem compra', async () => {
    const newcomer = await testApp.createUser('novato', { acceptedLegal: false });
    const organization = await api.request(newcomer, 'POST', '/v1/organizations', {
      name: 'Sem aceite',
      document: '11.222.333/0001-81',
    });
    expect(organization.statusCode).toBe(403);
    expect(organization.json().code).toBe('legal_acceptance_required');

    const { published } = await organizer();
    await api.expectStatus(
      api.request(newcomer, 'PUT', '/v1/me/profile', {
        fullName: 'Pessoa Nova',
        cpf: generateCpf(),
      }),
      200,
    );
    const order = await orderRequest(newcomer, published);
    expect(order.statusCode).toBe(403);
    expect(order.json().code).toBe('legal_acceptance_required');
  });
});

describe('exportação de dados', () => {
  it('devolve conta com CPF completo, consentimentos, pedidos e ingressos', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    await buyAndPay(buyer, published);

    const exported = await api.expectStatus(api.request(buyer, 'GET', '/v1/me/data-export'), 200);
    expect(exported.account).toMatchObject({ email: buyer.email, cpf: buyer.cpf });
    expect(exported.consents).toHaveLength(2);
    expect(exported.orders).toHaveLength(1);
    expect(exported.tickets).toHaveLength(1);
    expect(exported.refunds).toEqual([]);
  });
});

describe('exclusão de conta', () => {
  it('exige o e-mail da conta como confirmação', async () => {
    const user = await createBuyer();
    const response = await requestDeletion(user, 'outro@example.com');
    expect(response.statusCode).toBe(422);
  });

  it('bloqueia quem é o único proprietário de uma empresa', async () => {
    const { owner } = await organizer();
    const response = await requestDeletion(owner);
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe('sole_organization_owner');
  });

  it('bloqueia quem tem ingresso para evento futuro', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    await buyAndPay(buyer, published);
    const response = await requestDeletion(buyer);
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe('upcoming_tickets');
  });

  it('apaga os dados pessoais, mantém os pedidos e impede novo uso da conta', async () => {
    const { published } = await organizer();
    const buyer = await createBuyer();
    const { order } = await buyAndPay(buyer, published);
    await testApp.adminSql`
      update app.event_sessions set starts_at = now() - interval '1 day', ends_at = now() - interval '20 hours'
      where id = ${published.sessionId}`;

    const deletion = await api.expectStatus(requestDeletion(buyer), 200);
    expect(deletion.signInRemoved).toBe(false);

    const [stored] = await testApp.adminSql`
      select email, full_name, cpf_encrypted, cpf_hash, phone, deleted_at from app.users where id = ${buyer.id}`;
    expect(stored).toMatchObject({
      full_name: null,
      cpf_encrypted: null,
      cpf_hash: null,
      phone: null,
    });
    expect(stored!.email).toBe(`conta-excluida-${buyer.id}@meurole.invalid`);
    expect(stored!.deleted_at).not.toBeNull();

    const [keptOrder] =
      await testApp.adminSql`select status from app.orders where id = ${order.id}`;
    expect(keptOrder!.status).toBe('fulfilled');

    const profile = await api.request(buyer, 'PUT', '/v1/me/profile', {
      fullName: 'De Volta',
    });
    expect(profile.statusCode).toBe(403);
    expect(profile.json().code).toBe('account_deleted');
  });
});
