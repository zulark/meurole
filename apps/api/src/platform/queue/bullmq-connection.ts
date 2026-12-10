import type { Env } from '../config/env.js';

// Só o modo com Redis usa BullMQ; sem REDIS_URL as rotinas rodam no processo HTTP.
export function bullMqConnection(env: Env): { url: string; maxRetriesPerRequest: null } {
  if (!env.REDIS_URL) throw new Error('BullMQ precisa de REDIS_URL');
  return { url: env.REDIS_URL, maxRetriesPerRequest: null };
}
