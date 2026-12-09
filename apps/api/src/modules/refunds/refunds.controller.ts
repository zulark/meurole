import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  createRefundSchema,
  refundQuoteSchema,
  refundSchema,
  type CreateRefundInput,
  type RefundDto,
  type RefundQuoteDto,
} from '@meurole/contracts';
import { z } from 'zod';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import {
  ApiErrorResponse,
  ApiZodBody,
  ApiZodResponse,
  ZodValidationPipe,
} from '../../platform/http/zod.js';
import { Idempotent } from '../../platform/idempotency/idempotency.interceptor.js';
import { RefundsService } from './refunds.service.js';

@ApiTags('refunds')
@ApiBearerAuth()
@Controller()
export class RefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Get('orders/:orderId/refund-quote')
  @ApiZodResponse(
    200,
    refundQuoteSchema,
    'Quanto volta por ingresso agora: arrependimento legal (7 dias, até 48 h antes) ou política da empresa.',
  )
  quote(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ): Promise<RefundQuoteDto> {
    return this.refunds.quote(user, orderId);
  }

  @Post('orders/:orderId/refunds')
  @Idempotent()
  @ApiZodBody(createRefundSchema)
  @ApiZodResponse(
    201,
    refundSchema,
    'Sem orderItemIds, pede todos os ingressos reembolsáveis. Aprovado na hora quando a política permite.',
  )
  @ApiErrorResponse(409, 'refund_already_requested.')
  @ApiErrorResponse(422, 'refund_not_allowed, item_not_refundable, ticket_already_used.')
  request(
    @CurrentUser() user: AuthUser,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body(new ZodValidationPipe(createRefundSchema)) input: CreateRefundInput,
  ): Promise<RefundDto> {
    return this.refunds.request(user, orderId, input);
  }

  @Get('me/refunds')
  @ApiZodResponse(200, z.array(refundSchema), 'Últimos 50 reembolsos do usuário.')
  listMine(@CurrentUser() user: AuthUser): Promise<RefundDto[]> {
    return this.refunds.listMine(user);
  }
}
