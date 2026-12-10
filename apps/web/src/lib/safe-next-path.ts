// Só aceita caminho interno ("/algo"), nunca "//outro-site" nem URL completa: evita redirect aberto.
export function safeNextPath(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  return value;
}
