import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  checkInResultSchema,
  checkInSchema,
  type CheckInInput,
  type CheckInResultDto,
} from '@meurole/contracts';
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
import { CheckInService } from './check-in.service.js';

@ApiTags('organization check-in')
@ApiBearerAuth()
@Controller('organizations/:organizationId/check-ins')
export class CheckInController {
  constructor(private readonly checkIns: CheckInService) {}

  @Post()
  @HttpCode(200)
  @OrganizationRoute('owner', 'admin', 'operator')
  @ApiZodBody(checkInSchema)
  @ApiZodResponse(
    200,
    checkInResultSchema,
    'Entrada liberada; o ingresso passa a constar como usado.',
  )
  @ApiErrorResponse(404, 'Ingresso inexistente ou de outra empresa (ticket_not_found).')
  @ApiErrorResponse(
    409,
    'Ingresso já usado (ticket_already_used, com details.usedAt) ou cancelado (ticket_canceled).',
  )
  @ApiErrorResponse(
    422,
    'QR inválido (invalid_ticket_code), expirado (ticket_code_expired) ou de outra sessão (ticket_wrong_session).',
  )
  checkIn(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Body(new ZodValidationPipe(checkInSchema)) input: CheckInInput,
  ): Promise<CheckInResultDto> {
    return this.checkIns.checkIn(user, access, input);
  }
}
