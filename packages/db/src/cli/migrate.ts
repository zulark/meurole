import { runMigrations } from '../migrate.js';

const url = process.env.DATABASE_DIRECT_URL;
if (!url) {
  process.stderr.write('DATABASE_DIRECT_URL não definida (veja .env.example)\n');
  process.exit(1);
}

await runMigrations(url);
process.stdout.write('migrations aplicadas\n');
