import { Inject, Injectable } from '@nestjs/common';
import { jwtVerify, SignJWT } from 'jose';
import { ENV } from '../../platform/config/config.module.js';
import type { Env } from '../../platform/config/env.js';

const ISSUER = 'meurole:waiting-room';

// Token curto que prova que o usuário passou pela fila. Verificado só pela assinatura,
// sem ida ao Redis, no caminho quente do checkout.
@Injectable()
export class AdmissionTokens {
  private readonly secret: Uint8Array;

  constructor(@Inject(ENV) env: Env) {
    this.secret = new Uint8Array(Buffer.from(env.ADMISSION_TOKEN_SECRET, 'base64'));
  }

  issue(userId: string, sessionId: string, expiresAt: Date): Promise<string> {
    return new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(ISSUER)
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
      .sign(this.secret);
  }

  async isValid(token: string | undefined, userId: string, sessionId: string): Promise<boolean> {
    if (!token) return false;
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        issuer: ISSUER,
        subject: userId,
        algorithms: ['HS256'],
      });
      return payload.sid === sessionId;
    } catch {
      return false;
    }
  }
}
