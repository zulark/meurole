import 'server-only';

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

// Lido na hora do uso, não no import: o build roda sem .env (CI).
export function getDashboardEnv() {
  return {
    supabaseUrl: required(
      'SUPABASE_URL',
      process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL,
    ),
    // Chave publicável (sb_publishable_…), a mesma do app; nunca a sb_secret_.
    supabasePublishableKey: required(
      'SUPABASE_PUBLISHABLE_KEY',
      process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_KEY,
    ),
    apiUrl: process.env.API_URL ?? 'http://localhost:3333',
  };
}
