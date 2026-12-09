import { createHash } from 'node:crypto';
import {
  applyDecorators,
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
  HttpStatus,
  Injectable,
  type NestInterceptor,
  SetMetadata,
  UseInterceptors,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiHeader } from '@nestjs/swagger';
import { idempotencyKeys } from '@meurole/db';
import { and, eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { from, lastValueFrom, type Observable } from 'rxjs';
import type { AuthUser } from '../auth/jwt-verifier.js';
import { userContext } from '../auth/request-context.js';
import { DbService } from '../db/db.service.js';
import { conflict, DomainError, unprocessable } from '../errors/domain-error.js';

const IDEMPOTENCY_HEADER = 'idempotency-key';
const VALID_KEY = /^[\w-]{8,128}$/;
const SUCCESS_STATUS_KEY = 'idempotency:successStatus';

interface StoredError {
  code: string;
  message: string;
  details?: unknown;
}

// Mutações do checkout: repetir a mesma requisição (retry do app, rede instável) devolve a mesma
// resposta em vez de criar outro pedido ou cobrança.
export const Idempotent = (successStatus: number = HttpStatus.CREATED) =>
  applyDecorators(
    SetMetadata(SUCCESS_STATUS_KEY, successStatus),
    UseInterceptors(IdempotencyInterceptor),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Identificador único da intenção (ex.: UUID gerado pelo app). 8–128 caracteres.',
    }),
  );

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly db: DbService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return from(this.handle(context, next));
  }

  private async handle(context: ExecutionContext, next: CallHandler): Promise<unknown> {
    const request = context.switchToHttp().getRequest<FastifyRequest & { user: AuthUser }>();
    const reply = context.switchToHttp().getResponse<FastifyReply>();
    const key = request.headers[IDEMPOTENCY_HEADER];
    if (typeof key !== 'string' || !VALID_KEY.test(key)) {
      throw new BadRequestException('Header Idempotency-Key obrigatório (8–128 caracteres).');
    }

    const user = request.user;
    const route = `${request.method} ${request.url}`;
    const requestHash = createHash('sha256')
      .update(route)
      .update(JSON.stringify(request.body ?? null))
      .digest('base64url');
    const successStatus =
      this.reflector.get<number>(SUCCESS_STATUS_KEY, context.getHandler()) ?? HttpStatus.CREATED;

    const claimed = await this.db.transaction(userContext(user), async (transaction) => {
      const inserted = await transaction
        .insert(idempotencyKeys)
        .values({ userId: user.id, key, route, requestHash, status: 'in_progress' })
        .onConflictDoNothing()
        .returning({ key: idempotencyKeys.key });
      if (inserted.length > 0) return undefined;
      const [existing] = await transaction
        .select()
        .from(idempotencyKeys)
        .where(and(eq(idempotencyKeys.userId, user.id), eq(idempotencyKeys.key, key)));
      return existing;
    });

    if (claimed) {
      if (claimed.requestHash !== requestHash) {
        throw unprocessable(
          'idempotency_key_reused',
          'Esta Idempotency-Key já foi usada com outra requisição.',
        );
      }
      if (claimed.status === 'in_progress') {
        throw conflict(
          'idempotency_request_in_progress',
          'Requisição igual ainda em andamento. Tente de novo em instantes.',
        );
      }
      void reply.header('idempotent-replayed', 'true');
      if (claimed.responseCode && claimed.responseCode >= 400) {
        const storedError = claimed.responseBody as StoredError;
        throw new DomainError(
          storedError.code,
          storedError.message,
          claimed.responseCode,
          storedError.details,
        );
      }
      return claimed.responseBody;
    }

    try {
      const responseBody = await lastValueFrom(next.handle(), { defaultValue: null });
      await this.complete(user, key, successStatus, responseBody);
      return responseBody;
    } catch (error) {
      // Erros de regra são determinísticos: a repetição recebe o mesmo erro.
      // Falhas inesperadas liberam a chave para uma nova tentativa.
      if (error instanceof DomainError && error.status < 500) {
        const storedError: StoredError = {
          code: error.code,
          message: error.message,
          details: error.details,
        };
        await this.complete(user, key, error.status, storedError);
      } else {
        await this.release(user, key);
      }
      throw error;
    }
  }

  private async complete(user: AuthUser, key: string, responseCode: number, responseBody: unknown) {
    await this.db.transaction(userContext(user), (transaction) =>
      transaction
        .update(idempotencyKeys)
        .set({ status: 'completed', responseCode, responseBody })
        .where(and(eq(idempotencyKeys.userId, user.id), eq(idempotencyKeys.key, key))),
    );
  }

  private async release(user: AuthUser, key: string) {
    await this.db.transaction(userContext(user), (transaction) =>
      transaction
        .delete(idempotencyKeys)
        .where(and(eq(idempotencyKeys.userId, user.id), eq(idempotencyKeys.key, key))),
    );
  }
}
