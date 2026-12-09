import { randomUUID } from 'node:crypto';
import postgres, { type Sql } from 'postgres';
import { inject } from 'vitest';

let sql: Sql;

const organizationA = randomUUID();
const organizationB = randomUUID();

async function runAsRole<Result>(
  roleName: string,
  sessionSettings: Record<string, string>,
  work: (transaction: postgres.TransactionSql) => Promise<Result>,
): Promise<Result> {
  return sql.begin(async (transaction) => {
    await transaction`select set_config('role', ${roleName}, true)`;
    for (const [settingName, settingValue] of Object.entries(sessionSettings)) {
      await transaction`select set_config(${settingName}, ${settingValue}, true)`;
    }
    return work(transaction);
  }) as Promise<Result>;
}

beforeAll(async () => {
  sql = postgres(inject('databaseUrl'), { max: 2, onnotice: () => {} });
});

afterAll(async () => {
  await sql?.end();
});

describe('segurança do banco', () => {
  it('papéis do Supabase não acessam o schema app', async () => {
    for (const supabaseRole of ['anon', 'authenticated', 'service_role']) {
      await expect(
        runAsRole(supabaseRole, {}, (transaction) => transaction`select * from app.audit_log`),
      ).rejects.toThrow(/permission denied/);
    }
  });

  it('app_api só grava auditoria do próprio tenant', async () => {
    await runAsRole('app_api', { 'app.organization_id': organizationA }, async (transaction) => {
      await transaction`insert into app.audit_log (id, organization_id, action, entity) values (${randomUUID()}, ${organizationA}, 'test', 'x')`;
    });

    await expect(
      runAsRole(
        'app_api',
        { 'app.organization_id': organizationA },
        (transaction) =>
          transaction`insert into app.audit_log (id, organization_id, action, entity) values (${randomUUID()}, ${organizationB}, 'test', 'x')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('app_api só enxerga auditoria do próprio tenant', async () => {
    await sql`insert into app.audit_log (id, organization_id, action, entity) values (${randomUUID()}, ${organizationB}, 'test', 'y')`;

    const rowsVisibleToOrganizationA = await runAsRole(
      'app_api',
      { 'app.organization_id': organizationA },
      (transaction) => transaction`select organization_id from app.audit_log`,
    );
    expect(rowsVisibleToOrganizationA.length).toBeGreaterThan(0);
    expect(rowsVisibleToOrganizationA.every((row) => row.organization_id === organizationA)).toBe(
      true,
    );

    const rowsVisibleWithoutTenant = await runAsRole(
      'app_api',
      {},
      (transaction) => transaction`select 1 from app.audit_log`,
    );
    expect(rowsVisibleWithoutTenant).toHaveLength(0);
  });

  it('chaves de idempotência ficam isoladas por usuário', async () => {
    const userA = randomUUID();
    const userB = randomUUID();
    await runAsRole(
      'app_api',
      { 'app.user_id': userA },
      (transaction) =>
        transaction`insert into app.idempotency_keys (user_id, key, route, request_hash, status) values (${userA}, 'k1', 'POST /x', 'h', 'in_progress')`,
    );

    const keysVisibleToUserB = await runAsRole(
      'app_api',
      { 'app.user_id': userB },
      (transaction) => transaction`select 1 from app.idempotency_keys`,
    );
    expect(keysVisibleToUserB).toHaveLength(0);
  });

  it('app_api não altera nem apaga o outbox', async () => {
    await runAsRole(
      'app_api',
      {},
      (transaction) =>
        transaction`insert into app.outbox_events (aggregate, aggregate_id, type, payload) values ('order', ${randomUUID()}, 'Test', '{}')`,
    );
    await expect(
      runAsRole(
        'app_api',
        {},
        (transaction) => transaction`update app.outbox_events set published_at = now()`,
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      runAsRole('app_api', {}, (transaction) => transaction`delete from app.outbox_events`),
    ).rejects.toThrow(/permission denied/);
  });
});

describe('RLS do catálogo e das empresas', () => {
  const ownerA = randomUUID();
  const ownerB = randomUUID();
  const companyA = randomUUID();
  const companyB = randomUUID();
  const draftEventB = randomUUID();
  const publishedEventB = randomUUID();
  const sessionB = randomUUID();
  const ticketTypeB = randomUUID();
  const lotB = randomUUID();

  beforeAll(async () => {
    for (const [userId, email] of [
      [ownerA, `a-${ownerA}@example.com`],
      [ownerB, `b-${ownerB}@example.com`],
    ]) {
      await sql`insert into auth.users (id, email) values (${userId!}, ${email!})`;
      await sql`insert into app.users (id, email) values (${userId!}, ${email!})`;
    }
    await sql`insert into app.organizations (id, name, slug, created_by) values
      (${companyA}, 'A', ${`a-${companyA}`}, ${ownerA}), (${companyB}, 'B', ${`b-${companyB}`}, ${ownerB})`;
    await sql`insert into app.organization_members (organization_id, user_id, role) values
      (${companyA}, ${ownerA}, 'owner'), (${companyB}, ${ownerB}, 'owner')`;
    await sql`insert into app.events (id, organization_id, title, slug, venue_name, city, state, status) values
      (${draftEventB}, ${companyB}, 'Rascunho', ${`r-${draftEventB}`}, 'Local', 'Cidade', 'SP', 'draft'),
      (${publishedEventB}, ${companyB}, 'Publicado', ${`p-${publishedEventB}`}, 'Local', 'Cidade', 'SP', 'published')`;
    await sql`insert into app.event_sessions (id, organization_id, event_id, starts_at) values
      (${sessionB}, ${companyB}, ${publishedEventB}, now() + interval '10 days')`;
    await sql`insert into app.ticket_types (id, organization_id, event_id, session_id, name) values
      (${ticketTypeB}, ${companyB}, ${publishedEventB}, ${sessionB}, 'Pista')`;
    await sql`insert into app.lots (id, organization_id, event_id, session_id, ticket_type_id, sequence, name, price_cents, quantity) values
      (${lotB}, ${companyB}, ${publishedEventB}, ${sessionB}, ${ticketTypeB}, 1, '1º', 1000, 10)`;
  });

  const asTenantA = { 'app.user_id': ownerA, 'app.organization_id': companyA };

  it('outra empresa vê só o publicado de B, nunca o rascunho', async () => {
    const visibleEvents = await runAsRole(
      'app_api',
      asTenantA,
      (transaction) => transaction`select id from app.events where organization_id = ${companyB}`,
    );
    expect(visibleEvents.map((row) => row.id)).toEqual([publishedEventB]);
  });

  it('outra empresa não altera estoque nem eventos de B, mesmo sem filtro na query', async () => {
    const updatedLots = await runAsRole(
      'app_api',
      asTenantA,
      (transaction) => transaction`update app.lots set quantity = 1 returning id`,
    );
    expect(updatedLots).toHaveLength(0);

    const updatedEvents = await runAsRole(
      'app_api',
      asTenantA,
      (transaction) => transaction`update app.events set title = 'invadido' returning id`,
    );
    expect(updatedEvents).toHaveLength(0);
  });

  it('não dá para criar evento em nome de outra empresa', async () => {
    await expect(
      runAsRole(
        'app_api',
        asTenantA,
        (transaction) =>
          transaction`insert into app.events (id, organization_id, title, slug, venue_name, city, state)
            values (${randomUUID()}, ${companyB}, 'X', ${`x-${randomUUID()}`}, 'L', 'C', 'SP')`,
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('com o tenant A, ninguém se adiciona como membro de B', async () => {
    await expect(
      runAsRole(
        'app_api',
        asTenantA,
        (transaction) =>
          transaction`insert into app.organization_members (organization_id, user_id, role)
            values (${companyB}, ${ownerA}, 'owner')`,
      ),
    ).rejects.toThrow(/row-level security/);

    const membersOfB =
      await sql`select user_id from app.organization_members where organization_id = ${companyB}`;
    expect(membersOfB.map((row) => row.user_id)).toEqual([ownerB]);
  });

  it('sem tenant, o usuário só enxerga as próprias associações', async () => {
    const visibleMemberships = await runAsRole(
      'app_api',
      { 'app.user_id': ownerA },
      (transaction) => transaction`select organization_id from app.organization_members`,
    );
    expect(visibleMemberships.map((row) => row.organization_id)).toEqual([companyA]);
  });

  it('usuário não lê o perfil de quem não é colega de empresa', async () => {
    const visibleUsers = await runAsRole(
      'app_api',
      { 'app.user_id': ownerA },
      (transaction) => transaction`select id from app.users where id = ${ownerB}`,
    );
    expect(visibleUsers).toHaveLength(0);
  });
});

describe('segurança da venda', () => {
  it('app_api não lê nem altera contadores de cota e eventos de pagamento', async () => {
    const buyer = { 'app.user_id': randomUUID() };
    for (const statement of [
      'select * from app.quota_counters',
      'select * from app.payment_events',
      'update app.quota_counters set used = 0',
    ]) {
      await expect(
        runAsRole('app_api', buyer, (transaction) => transaction.unsafe(statement)),
      ).rejects.toThrow(/permission denied/);
    }
  });

  it('funções de reserva não funcionam sem usuário no contexto', async () => {
    const [result] = await runAsRole(
      'app_api',
      {},
      (transaction) =>
        transaction`select app.reserve_lot_stock(${randomUUID()}::uuid, 1) as reserved,
          app.reserve_quota('event_cpf', ${randomUUID()}::uuid, 'x', 1, 10) as quota`,
    );
    expect(result).toEqual({ reserved: false, quota: false });
  });

  it('comprador não emite ingresso nem altera estoque direto', async () => {
    const buyer = { 'app.user_id': randomUUID() };
    await expect(
      runAsRole('app_api', buyer, (transaction) =>
        transaction.unsafe('insert into app.tickets (id) values (gen_random_uuid())'),
      ),
    ).rejects.toThrow(/permission denied/);
    const updatedLots = await runAsRole(
      'app_api',
      buyer,
      (transaction) => transaction`update app.lots set sold = 0 returning id`,
    );
    expect(updatedLots).toHaveLength(0);
  });
});

describe('segurança dos reembolsos', () => {
  const insertRefund = (userId: string, status: string) =>
    `insert into app.refunds (id, organization_id, order_id, payment_id, user_id, requested_by, origin, basis, status, amount_cents)
     values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), '${userId}', '${userId}', 'buyer', 'legal_withdrawal', '${status}', 100)`;

  it('comprador não cria reembolso já aprovado nem em nome de outra pessoa', async () => {
    const buyerId = randomUUID();
    const buyer = { 'app.user_id': buyerId };
    await expect(
      runAsRole('app_api', buyer, (transaction) =>
        transaction.unsafe(insertRefund(buyerId, 'approved')),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      runAsRole('app_api', buyer, (transaction) =>
        transaction.unsafe(insertRefund(randomUUID(), 'requested')),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('app_api não aprova nem altera reembolsos', async () => {
    await expect(
      runAsRole('app_api', { 'app.user_id': randomUUID() }, (transaction) =>
        transaction.unsafe("update app.refunds set status = 'approved'"),
      ),
    ).rejects.toThrow(/permission denied/);
  });
});
