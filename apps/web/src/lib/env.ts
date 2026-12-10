import 'server-only';

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

// Lido na hora do uso, não no import: o build roda sem .env (CI).
export function getWebEnv() {
  return {
    supabaseUrl: required(
      'SUPABASE_URL',
      process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL,
    ),
    // Chave publicável (sb_publishable_…); nunca a sb_secret_.
    supabasePublishableKey: required(
      'SUPABASE_PUBLISHABLE_KEY',
      process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_KEY,
    ),
    apiUrl: process.env.API_URL ?? 'http://localhost:3333',
    // Mesmo valor da INTERNAL_API_TOKEN da API; repassa o IP do visitante para o rate limit.
    internalApiToken: process.env.INTERNAL_API_TOKEN ?? null,
    // Chave publicável do Stripe (pk_…), entregue ao navegador para o formulário do cartão.
    stripePublishableKey:
      process.env.STRIPE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? null,
  };
}
