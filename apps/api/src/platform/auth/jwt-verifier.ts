import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';

export interface AuthUser {
  id: string;
  email?: string;
  role: string;
  sessionId?: string;
}

export const JWT_KEY_SOURCE = Symbol('JWT_KEY_SOURCE');

export function supabaseJwks(supabaseUrl: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL('/auth/v1/.well-known/jwks.json', supabaseUrl), {
    cacheMaxAge: 10 * 60_000,
    cooldownDuration: 30_000,
  });
}

@Injectable()
export class JwtVerifier {
  private readonly issuer: string;

  constructor(
    @Inject(JWT_KEY_SOURCE) private readonly signingKeys: JWTVerifyGetKey,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.issuer = new URL('/auth/v1', env.SUPABASE_URL).toString();
  }

  async verify(token: string): Promise<AuthUser> {
    const { payload } = await jwtVerify(token, this.signingKeys, {
      issuer: this.issuer,
      audience: this.env.SUPABASE_JWT_AUDIENCE,
      algorithms: ['ES256', 'RS256'],
      clockTolerance: 5,
    });
    if (!payload.sub) throw new Error('token sem sub');
    return {
      id: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      role: typeof payload.role === 'string' ? payload.role : 'authenticated',
      sessionId: typeof payload.session_id === 'string' ? payload.session_id : undefined,
    };
  }
}
