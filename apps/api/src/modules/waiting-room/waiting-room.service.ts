import { Inject, Injectable, Logger } from '@nestjs/common';
import type { QueueStatusDto } from '@meurole/contracts';
import { eventSessions } from '@meurole/db';
import { eq } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { userContext } from '../../platform/auth/request-context.js';
import { DbService } from '../../platform/db/db.service.js';
import { notFound } from '../../platform/errors/domain-error.js';
import { REDIS } from '../../platform/redis/redis.module.js';
import { AdmissionTokens } from './admission-token.js';

export const ADMISSION_TTL_MS = 15 * 60 * 1000;
const ACTIVE_SESSIONS_KEY = 'waiting-room:active';

const keys = (sessionId: string) => ({
  waiting: `waiting-room:${sessionId}:waiting`,
  admitted: `waiting-room:${sessionId}:admitted`,
  sequence: `waiting-room:${sessionId}:sequence`,
  rate: `waiting-room:${sessionId}:rate`,
});

// Entrar na fila é idempotente: quem já está esperando ou admitido mantém o lugar.
// Retorna {estado, valor}: estado 1 = admitido (valor = expiração), 0 = esperando (valor = posição).
const JOIN_SCRIPT = `
local admittedUntil = redis.call('ZSCORE', KEYS[2], ARGV[1])
if admittedUntil and tonumber(admittedUntil) > tonumber(ARGV[2]) then
  return {1, admittedUntil}
end
local rank = redis.call('ZRANK', KEYS[1], ARGV[1])
if not rank then
  local sequence = redis.call('INCR', KEYS[3])
  redis.call('ZADD', KEYS[1], sequence, ARGV[1])
  rank = redis.call('ZRANK', KEYS[1], ARGV[1])
end
redis.call('SET', KEYS[4], ARGV[3])
redis.call('SADD', KEYS[5], ARGV[4])
return {0, tostring(rank)}
`;

// Move até N usuários da espera para admitidos e limpa admissões vencidas.
const ADMIT_SCRIPT = `
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now)
local rate = tonumber(redis.call('GET', KEYS[3]) or '60')
local batch = math.max(1, math.ceil(rate / 60))
local popped = redis.call('ZPOPMIN', KEYS[1], batch)
for index = 1, #popped, 2 do
  redis.call('ZADD', KEYS[2], now + tonumber(ARGV[2]), popped[index])
end
if redis.call('ZCARD', KEYS[1]) == 0 and redis.call('ZCARD', KEYS[2]) == 0 then
  redis.call('SREM', KEYS[4], ARGV[3])
end
return #popped / 2
`;

@Injectable()
export class WaitingRoomService {
  private readonly logger = new Logger(WaitingRoomService.name);

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    private readonly db: DbService,
    private readonly admissionTokens: AdmissionTokens,
  ) {}

  async join(user: AuthUser, sessionId: string): Promise<QueueStatusDto> {
    const session = await this.findSession(user, sessionId);
    if (session.queueMode === 'off') return notRequired();

    const sessionKeys = keys(sessionId);
    const [state, value] = (await this.redis.eval(
      JOIN_SCRIPT,
      5,
      sessionKeys.waiting,
      sessionKeys.admitted,
      sessionKeys.sequence,
      sessionKeys.rate,
      ACTIVE_SESSIONS_KEY,
      user.id,
      Date.now(),
      session.queueAdmitPerMinute,
      sessionId,
    )) as [number, string];

    if (state === 1) return this.admitted(user.id, sessionId, Number(value));
    return waiting(Number(value) + 1);
  }

  async status(user: AuthUser, sessionId: string): Promise<QueueStatusDto> {
    const session = await this.findSession(user, sessionId);
    if (session.queueMode === 'off') return notRequired();

    const sessionKeys = keys(sessionId);
    const [admittedUntil, rank] = await Promise.all([
      this.redis.zscore(sessionKeys.admitted, user.id),
      this.redis.zrank(sessionKeys.waiting, user.id),
    ]);
    if (admittedUntil && Number(admittedUntil) > Date.now()) {
      return this.admitted(user.id, sessionId, Number(admittedUntil));
    }
    if (rank !== null) return waiting(rank + 1);
    return {
      state: 'not_in_queue',
      position: null,
      admissionToken: null,
      admissionExpiresAt: null,
    };
  }

  // Chamado pelo worker a cada segundo.
  async admitNextBatches(): Promise<number> {
    const sessionIds = await this.redis.smembers(ACTIVE_SESSIONS_KEY);
    let admittedTotal = 0;
    for (const sessionId of sessionIds) {
      const sessionKeys = keys(sessionId);
      const admitted = (await this.redis.eval(
        ADMIT_SCRIPT,
        4,
        sessionKeys.waiting,
        sessionKeys.admitted,
        sessionKeys.rate,
        ACTIVE_SESSIONS_KEY,
        Date.now(),
        ADMISSION_TTL_MS,
        sessionId,
      )) as number;
      admittedTotal += admitted;
    }
    if (admittedTotal > 0) this.logger.debug({ admittedTotal }, 'usuários admitidos');
    return admittedTotal;
  }

  private async admitted(userId: string, sessionId: string, expiresAtMs: number) {
    const expiresAt = new Date(expiresAtMs);
    return {
      state: 'admitted' as const,
      position: null,
      admissionToken: await this.admissionTokens.issue(userId, sessionId, expiresAt),
      admissionExpiresAt: expiresAt.toISOString(),
    };
  }

  private async findSession(user: AuthUser, sessionId: string) {
    const [session] = await this.db.transaction(userContext(user), (transaction) =>
      transaction
        .select({
          queueMode: eventSessions.queueMode,
          queueAdmitPerMinute: eventSessions.queueAdmitPerMinute,
        })
        .from(eventSessions)
        .where(eq(eventSessions.id, sessionId)),
    );
    if (!session) throw notFound('session_not_found', 'Sessão não encontrada.');
    return session;
  }
}

function notRequired(): QueueStatusDto {
  return { state: 'not_required', position: null, admissionToken: null, admissionExpiresAt: null };
}

function waiting(position: number): QueueStatusDto {
  return { state: 'waiting', position, admissionToken: null, admissionExpiresAt: null };
}
