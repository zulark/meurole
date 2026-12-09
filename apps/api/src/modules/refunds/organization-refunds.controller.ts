import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  refundSchema,
  refundsQuerySchema,
  refundStatusSchema,
  rejectRefundSchema,
  type RefundDto,
  type RejectRefundInput,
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
import {
  CurrentOrganization,
  OrganizationRoute,
  type OrganizationAccess,
} from '../organizations/organization-access.js';
import { RefundsService } from './refunds.service.js';

@ApiTags('refunds')
@ApiBearerAuth()
@Controller('organizations/:organizationId/refunds')
export class OrganizationRefundsController {
  constructor(private readonly refunds: RefundsService) {}

  @Get()
  @OrganizationRoute('owner', 'admin', 'finance')
  @ApiQuery({ name: 'status', required: false, enum: refundStatusSchema.options })
  @ApiZodResponse(200, z.array(refundSchema), 'Últimos 100 reembolsos da empresa.')
  list(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Query(new ZodValidationPipe(refundsQuerySchema)) query: z.infer<typeof refundsQuerySchema>,
  ): Promise<RefundDto[]> {
    return this.refunds.listForOrganization(user, access, query.status);
  }

  @Post(':refundId/approve')
  @OrganizationRoute('owner', 'admin', 'finance')
  @ApiZodResponse(201, refundSchema, 'Cancela os ingressos, devolve-os à venda e reembolsa.')
  @ApiErrorResponse(409, 'refund_already_decided.')
  @ApiErrorResponse(422, 'ticket_already_used, refund_exceeds_payment.')
  approve(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('refundId', ParseUUIDPipe) refundId: string,
  ): Promise<RefundDto> {
    return this.refunds.approveForOrganization(user, access, refundId);
  }

  @Post(':refundId/reject')
  @OrganizationRoute('owner', 'admin', 'finance')
  @ApiZodBody(rejectRefundSchema)
  @ApiZodResponse(201, refundSchema)
  @ApiErrorResponse(409, 'refund_already_decided.')
  reject(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body(new ZodValidationPipe(rejectRefundSchema)) input: RejectRefundInput,
  ): Promise<RefundDto> {
    return this.refunds.reject(user, access, refundId, input.reason);
  }

  @Post(':refundId/retry')
  @OrganizationRoute('owner', 'admin', 'finance')
  @ApiZodResponse(201, refundSchema, 'Tenta de novo um reembolso que falhou no provedor.')
  @ApiErrorResponse(409, 'refund_not_failed.')
  retry(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('refundId', ParseUUIDPipe) refundId: string,
  ): Promise<RefundDto> {
    return this.refunds.retry(user, access, refundId);
  }
}
