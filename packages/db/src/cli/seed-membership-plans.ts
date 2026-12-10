import { createDb } from '../client.js';
import { upsertMembershipPlans } from '../membership-plans.js';

// Planos do Clube Rolezeiro (dados de referência, valem em qualquer ambiente):
//   pnpm --filter @meurole/db seed:plans
// Os price ids do Stripe vêm de STRIPE_PRICE_ROLEZEIRO_MONTH e afins (veja .env.example).

const databaseUrl = process.env.DATABASE_DIRECT_URL;
if (!databaseUrl) {
  process.stderr.write('DATABASE_DIRECT_URL não definida (veja .env.example).\n');
  process.exit(1);
}

const { sql, db } = createDb(databaseUrl, { max: 1, applicationName: 'meurole-seed-plans' });
try {
  const planCount = await upsertMembershipPlans(db);
  process.stdout.write(`${planCount} planos do clube gravados.\n`);
} finally {
  await sql.end();
}
