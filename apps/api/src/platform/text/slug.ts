import { randomBytes } from 'node:crypto';

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

// Sufixo aleatório evita colisão sem precisar consultar o banco antes.
export function uniqueSlug(text: string): string {
  const suffix = randomBytes(4).toString('hex').slice(0, 6);
  const base = slugify(text);
  return base ? `${base}-${suffix}` : suffix;
}
