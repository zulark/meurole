import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyReply } from 'fastify';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/env.js';
import { DomainError } from '../errors/domain-error.js';
import { clientKey, isInternalServerRequest } from './client-key.js';
import {
  DEFAULT_RATE_LIMIT,
  RATE_LIMIT,
  type RateLimitPolicy,
  SKIP_RATE_LIMIT,
} from './rate-limit.decorator.js';
import type { RateLimitStore } from './rate-limit.store.js';

export const RATE_LIMIT_STORE = Symbol('RATE_LIMIT_STORE');

// Registrado depois do AuthGuard, para já saber quem é o usuário.
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);
  private readonly enabled: boolean;

  constructor(
    private readonly reflector: Reflector,
    @Inject(RATE_LIMIT_STORE) private readonly store: RateLimitStore,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.enabled = env.RATE_LIMIT_ENABLED ?? env.NODE_ENV !== 'test';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.enabled || context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(SKIP_RATE_LIMIT, targets)) return true;
    const policy =
      this.reflector.getAllAndOverride<RateLimitPolicy>(RATE_LIMIT, targets) ?? DEFAULT_RATE_LIMIT;

    const http = context.switchToHttp();
    if (isInternalServerRequest(http.getRequest(), this.env.INTERNAL_API_TOKEN)) return true;
    const key = `${policy.name}:${clientKey(http.getRequest(), this.env.INTERNAL_API_TOKEN)}`;
    const windowMs = policy.windowSeconds * 1000;

    let hit;
    try {
      hit = await this.store.hit(key, windowMs);
    } catch (error) {
      // Redis fora do ar não derruba a API: segue sem limite.
      this.logger.warn({ error }, 'rate limit indisponível');
      return true;
    }

    const reply = http.getResponse<FastifyReply>();
    const remaining = Math.max(0, policy.limit - hit.count);
    const resetSeconds = Math.ceil(hit.resetInMs / 1000);
    void reply.header('ratelimit-limit', policy.limit);
    void reply.header('ratelimit-remaining', remaining);
    void reply.header('ratelimit-reset', resetSeconds);
    if (hit.count <= policy.limit) return true;

    void reply.header('retry-after', resetSeconds);
    throw new DomainError(
      'rate_limited',
      'Muitas requisições. Tente de novo em instantes.',
      HttpStatus.TOO_MANY_REQUESTS,
      { retryAfterSeconds: resetSeconds },
    );
  }
}
