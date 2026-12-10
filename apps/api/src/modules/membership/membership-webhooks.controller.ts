import { Controller, Headers, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { Public } from '../../platform/auth/decorators.js';
import { DomainError } from '../../platform/errors/domain-error.js';
import { SkipRateLimit } from '../../platform/rate-limit/rate-limit.decorator.js';
import { MembershipEventsService } from './membership-events.service.js';

// Endpoint próprio das assinaturas, com segredo próprio: o parser de pagamentos não conhece assinaturas.
@Controller('webhooks')
export class MembershipWebhooksController {
  constructor(private readonly membershipEvents: MembershipEventsService) {}

  // Erro inesperado responde 500 e o Stripe reenvia com backoff.
  @Post('stripe-billing')
  @Public()
  @SkipRateLimit()
  @HttpCode(200)
  @ApiExcludeEndpoint()
  async stripeBilling(
    @Req() request: RawBodyRequest<FastifyRequest>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<{ received: true; outcome: string }> {
    if (!request.rawBody) throw new DomainError('raw_body_missing', 'Corpo cru indisponível.', 400);
    const outcome = await this.membershipEvents.handleWebhook(request.rawBody, signature);
    return { received: true, outcome };
  }
}
