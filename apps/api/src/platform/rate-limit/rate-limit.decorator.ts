import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT = 'rateLimit:policy';
export const SKIP_RATE_LIMIT = 'rateLimit:skip';

export interface RateLimitPolicy {
  // Nome do balde: rotas com o mesmo nome dividem o contador.
  name: string;
  limit: number;
  windowSeconds: number;
}

export const DEFAULT_RATE_LIMIT: RateLimitPolicy = {
  name: 'default',
  limit: 120,
  windowSeconds: 60,
};

export const RateLimit = (policy: RateLimitPolicy) => SetMetadata(RATE_LIMIT, policy);

// Rotas protegidas de outro jeito (assinatura do webhook) ou chamadas por monitoramento.
export const SkipRateLimit = () => SetMetadata(SKIP_RATE_LIMIT, true);
