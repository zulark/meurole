import type { DbContext } from '../db/db.service.js';
import type { AuthUser } from './jwt-verifier.js';

export function userContext(user: AuthUser): DbContext {
  return { userId: user.id, userEmail: user.email?.toLowerCase() };
}

export function organizationContext(user: AuthUser, organizationId: string): DbContext {
  return { ...userContext(user), organizationId };
}
