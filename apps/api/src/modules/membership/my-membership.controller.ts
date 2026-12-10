import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  membershipCheckoutResponseSchema,
  membershipCheckoutSchema,
  membershipPortalResponseSchema,
  myMembershipResponseSchema,
  type MembershipCheckoutInput,
  type MembershipCheckoutResponseDto,
  type MembershipPortalResponseDto,
  type MyMembershipResponseDto,
} from '@meurole/contracts';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import {
  ApiErrorResponse,
  ApiZodBody,
  ApiZodResponse,
  ZodValidationPipe,
} from '../../platform/http/zod.js';
import { RateLimit } from '../../platform/rate-limit/rate-limit.decorator.js';
import { MembershipService } from './membership.service.js';

@ApiTags('membership')
@ApiBearerAuth()
@Controller('me/membership')
export class MyMembershipController {
  constructor(private readonly membership: MembershipService) {}

  @Get()
  @ApiZodResponse(
    200,
    myMembershipResponseSchema,
    'Assinatura mais recente (null se nunca assinou).',
  )
  mine(@CurrentUser() user: AuthUser): Promise<MyMembershipResponseDto> {
    return this.membership.getMine(user);
  }

  @Post('checkout')
  @RateLimit({ name: 'membership-checkout', limit: 10, windowSeconds: 60 })
  @ApiZodBody(membershipCheckoutSchema)
  @ApiZodResponse(201, membershipCheckoutResponseSchema, 'URL do Checkout hospedado do Stripe.')
  @ApiErrorResponse(409, 'Já assina, ou o CPF já tem assinatura em outra conta.')
  @ApiErrorResponse(422, 'Perfil sem nome e CPF (profile_incomplete).')
  checkout(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(membershipCheckoutSchema)) input: MembershipCheckoutInput,
  ): Promise<MembershipCheckoutResponseDto> {
    return this.membership.createCheckout(user, input.planId);
  }

  @Post('portal')
  @RateLimit({ name: 'membership-portal', limit: 10, windowSeconds: 60 })
  @ApiZodResponse(201, membershipPortalResponseSchema, 'URL do portal de assinatura do Stripe.')
  @ApiErrorResponse(404, 'Nunca assinou (membership_not_found).')
  portal(@CurrentUser() user: AuthUser): Promise<MembershipPortalResponseDto> {
    return this.membership.createPortal(user);
  }

  @Post('cancel')
  @HttpCode(200)
  @RateLimit({ name: 'membership-cancel', limit: 5, windowSeconds: 60 })
  @ApiZodResponse(
    200,
    myMembershipResponseSchema,
    'Arrependimento: cancela na hora e devolve o valor integral, dentro de 7 dias da primeira assinatura.',
  )
  @ApiErrorResponse(404, 'Sem assinatura em andamento (membership_not_found).')
  @ApiErrorResponse(422, 'Prazo de arrependimento encerrado (withdrawal_period_over).')
  cancel(@CurrentUser() user: AuthUser): Promise<MyMembershipResponseDto> {
    return this.membership.withdraw(user);
  }
}
