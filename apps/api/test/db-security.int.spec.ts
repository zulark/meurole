import { randomUUID } from 'node:crypto';
import postgres, { type Sql } from 'postgres';
import { startInfra, type TestInfra } from './support/containers.js';

let infra: TestInfra;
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
  infra = await startInfra();
  sql = postgres(infra.databaseUrl, { max: 2, onnotice: () => {} });
});

afterAll(async () => {
  await sql?.end();
  await infra?.stop();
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
