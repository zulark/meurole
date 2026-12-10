import Constants from 'expo-constants';

function required(name: string, value: string | undefined): string {
  if (!value)
    throw new Error(`Variável de ambiente ausente: ${name}. Confira o .env na raiz do monorepo.`);
  return value;
}

// Em desenvolvimento, a API roda na mesma máquina do Metro: o IP dela serve para o celular também.
function developmentApiUrl(): string {
  const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${metroHost ?? 'localhost'}:3333`;
}

export const mobileEnv = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? developmentApiUrl(),
  supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: required(
    'EXPO_PUBLIC_SUPABASE_KEY',
    process.env.EXPO_PUBLIC_SUPABASE_KEY,
  ),
  stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
};
