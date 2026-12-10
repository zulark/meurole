import { createTestApp, type TestApp } from './support/test-app.js';

let testApp: TestApp;

beforeAll(async () => {
  testApp = await createTestApp();
});

afterAll(async () => {
  await testApp?.close();
});

// Toda tabela, coluna e tipo do schema app tem descrição em português (COMMENT ON),
// que o Table Editor do Supabase mostra. Criou algo novo? Comente na mesma migration.
describe('descrições do schema app', () => {
  it('não há tabela, coluna nem tipo sem descrição', async () => {
    const undescribed = await testApp.adminSql`
      select cls.relname as name
        from pg_class cls join pg_namespace ns on ns.oid = cls.relnamespace
       where ns.nspname = 'app' and cls.relkind = 'r'
         and obj_description(cls.oid, 'pg_class') is null
      union all
      select cls.relname || '.' || att.attname
        from pg_attribute att
        join pg_class cls on cls.oid = att.attrelid
        join pg_namespace ns on ns.oid = cls.relnamespace
       where ns.nspname = 'app' and cls.relkind = 'r' and att.attnum > 0 and not att.attisdropped
         and col_description(cls.oid, att.attnum) is null
      union all
      select 'tipo ' || typ.typname
        from pg_type typ join pg_namespace ns on ns.oid = typ.typnamespace
       where ns.nspname = 'app' and typ.typtype = 'e'
         and obj_description(typ.oid, 'pg_type') is null`;
    expect(undescribed.map((row) => row.name)).toEqual([]);
  });
});
