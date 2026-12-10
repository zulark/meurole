import { Controller, Headers, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { Public } from '../../platform/auth/decorators.js';
import { SkipRateLimit } from '../../platform/rate-limit/rate-limit.decorator.js';
import { DomainError } from '../../platform/errors/domain-error.js';
import { PaymentEventsService } from './payment-events.service.js';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly paymentEvents: PaymentEventsService) {}

  // Erro inesperado responde 500 e o Stripe reenvia com backoff.
  @Post('stripe')
  @Public()
  @SkipRateLimit()
  @HttpCode(200)
  @ApiExcludeEndpoint()
  async stripe(
    @Req() request: RawBodyRequest<FastifyRequest>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<{ received: true; outcome: string }> {
    if (!request.rawBody) throw new DomainError('raw_body_missing', 'Corpo cru indisponível.', 400);
    const outcome = await this.paymentEvents.handleWebhook(request.rawBody, signature);
    return { received: true, outcome };
  }
}
