// Papéis assumidos via SET LOCAL ROLE em cada transação, para o RLS valer (ADR-014).
export const DB_ROLES = {
  api: 'app_api',
  worker: 'app_worker',
} as const;

export type DbRole = (typeof DB_ROLES)[keyof typeof DB_ROLES];
