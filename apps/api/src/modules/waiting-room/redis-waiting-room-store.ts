import type { Redis } from 'ioredis';
import type { QueuePlacement, WaitingRoomStore } from './waiting-room-store.js';

const ACTIVE_SESSIONS_KEY = 'waiting-room:active';

const keys = (sessionId: string) => ({
  waiting: `waiting-room:${sessionId}:waiting`,
  admitted: `waiting-room:${sessionId}:admitted`,
  sequence: `waiting-room:${sessionId}:sequence`,
  rate: `waiting-room:${sessionId}:rate`,
});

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

// Fila em sorted sets: compartilhada entre todas as instâncias da API e o worker.
export class RedisWaitingRoomStore implements WaitingRoomStore {
  constructor(private readonly redis: Redis) {}

  async join(
    sessionId: string,
    userId: string,
    admitPerMinute: number,
    nowMs: number,
  ): Promise<QueuePlacement> {
    const sessionKeys = keys(sessionId);
    const [state, value] = (await this.redis.eval(
      JOIN_SCRIPT,
      5,
      sessionKeys.waiting,
      sessionKeys.admitted,
      sessionKeys.sequence,
      sessionKeys.rate,
      ACTIVE_SESSIONS_KEY,
      userId,
      nowMs,
      admitPerMinute,
      sessionId,
    )) as [number, string];
    if (state === 1) return { state: 'admitted', admittedUntilMs: Number(value) };
    return { state: 'waiting', position: Number(value) + 1 };
  }

  async find(sessionId: string, userId: string, nowMs: number): Promise<QueuePlacement | null> {
    const sessionKeys = keys(sessionId);
    const [admittedUntil, rank] = await Promise.all([
      this.redis.zscore(sessionKeys.admitted, userId),
      this.redis.zrank(sessionKeys.waiting, userId),
    ]);
    if (admittedUntil && Number(admittedUntil) > nowMs) {
      return { state: 'admitted', admittedUntilMs: Number(admittedUntil) };
    }
    if (rank !== null) return { state: 'waiting', position: rank + 1 };
    return null;
  }

  activeSessionIds(): Promise<string[]> {
    return this.redis.smembers(ACTIVE_SESSIONS_KEY);
  }

  async admitBatch(sessionId: string, nowMs: number, admissionTtlMs: number): Promise<number> {
    const sessionKeys = keys(sessionId);
    return (await this.redis.eval(
      ADMIT_SCRIPT,
      4,
      sessionKeys.waiting,
      sessionKeys.admitted,
      sessionKeys.rate,
      ACTIVE_SESSIONS_KEY,
      nowMs,
      admissionTtlMs,
      sessionId,
    )) as number;
  }
}
