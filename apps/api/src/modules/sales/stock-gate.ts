import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS } from '../../platform/redis/redis.module.js';

export type GateDecision = 'taken' | 'sold_out' | 'unknown';

const GATE_TTL_SECONDS = 60;

// Retorna 1 (pegou), 0 (sem saldo) ou -1 (sem contador: decide o banco).
const TAKE_SCRIPT = `
local remaining = redis.call('GET', KEYS[1])
if not remaining then return -1 end
if tonumber(remaining) >= tonumber(ARGV[1]) then
  redis.call('DECRBY', KEYS[1], ARGV[1])
  return 1
end
return 0
`;

const GIVE_BACK_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then
  return redis.call('INCRBY', KEYS[1], ARGV[1])
end
return -1
`;

// Portão otimista na frente do Postgres: corta a demanda de lotes esgotados sem tocar no banco.
// O banco continua sendo a fonte da verdade (UPDATE condicional); o contador expira em 60 s e é
// recriado a partir do banco, o que limita qualquer divergência. Redis fora do ar = tudo vai ao banco.
// Sem Redis configurado o portão fica desligado: toda decisão é do banco.
@Injectable()
export class StockGate {
  private readonly logger = new Logger(StockGate.name);

  constructor(@Inject(REDIS) private readonly redis: Redis | null) {}

  async take(lotId: string, amount: number): Promise<GateDecision> {
    if (!this.redis) return 'unknown';
    try {
      const result = await this.redis.eval(TAKE_SCRIPT, 1, gateKey(lotId), amount);
      if (result === 1) return 'taken';
      if (result === 0) return 'sold_out';
      return 'unknown';
    } catch (error) {
      this.logger.warn({ error }, 'portão de estoque indisponível; seguindo pelo banco');
      return 'unknown';
    }
  }

  async giveBack(lotId: string, amount: number): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.eval(GIVE_BACK_SCRIPT, 1, gateKey(lotId), amount);
    } catch (error) {
      this.logger.warn({ error }, 'não foi possível devolver ao portão de estoque');
    }
  }

  async seed(remainingByLot: Map<string, number>): Promise<void> {
    if (!this.redis || remainingByLot.size === 0) return;
    try {
      const pipeline = this.redis.pipeline();
      for (const [lotId, remaining] of remainingByLot) {
        pipeline.set(gateKey(lotId), Math.max(remaining, 0), 'EX', GATE_TTL_SECONDS, 'NX');
      }
      await pipeline.exec();
    } catch (error) {
      this.logger.warn({ error }, 'não foi possível semear o portão de estoque');
    }
  }

  async forget(lotIds: string[]): Promise<void> {
    if (!this.redis || lotIds.length === 0) return;
    try {
      await this.redis.del(...lotIds.map(gateKey));
    } catch (error) {
      this.logger.warn({ error }, 'não foi possível limpar o portão de estoque');
    }
  }
}

function gateKey(lotId: string): string {
  return `stock-gate:lot:${lotId}`;
}
