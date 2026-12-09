import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  acceptInviteSchema,
  createdInviteSchema,
  createInviteSchema,
  inviteSchema,
  type CreatedInviteDto,
  type CreateInviteInput,
  type InviteDto,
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
import { InvitesService } from './invites.service.js';
import {
  CurrentOrganization,
  MANAGER_ROLES,
  OrganizationRoute,
  type OrganizationAccess,
} from './organization-access.js';

@ApiTags('organizations')
@ApiBearerAuth()
@Controller('organizations/:organizationId/invites')
export class OrganizationInvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Post()
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(createInviteSchema)
  @ApiZodResponse(201, createdInviteSchema, 'O token só aparece nesta resposta.')
  @ApiErrorResponse(409, 'Pessoa já é membro (already_member).')
  create(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Body(new ZodValidationPipe(createInviteSchema)) input: CreateInviteInput,
  ): Promise<CreatedInviteDto> {
    return this.invites.create(user, access, input);
  }

  @Get()
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodResponse(200, z.array(inviteSchema), 'Convites pendentes.')
  list(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
  ): Promise<InviteDto[]> {
    return this.invites.listPending(user, access);
  }

  @Delete(':inviteId')
  @HttpCode(204)
  @OrganizationRoute(...MANAGER_ROLES)
  async revoke(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ): Promise<void> {
    await this.invites.revoke(user, access, inviteId);
  }
}

@ApiTags('me')
@ApiBearerAuth()
@Controller()
export class MyInvitesController {
  constructor(private readonly invites: InvitesService) {}

  @Get('me/invites')
  @ApiZodResponse(200, z.array(inviteSchema), 'Convites pendentes para o e-mail do usuário.')
  listMine(@CurrentUser() user: AuthUser): Promise<InviteDto[]> {
    return this.invites.listMine(user);
  }

  @Post('invites/accept')
  @ApiZodBody(acceptInviteSchema)
  @ApiZodResponse(201, z.object({ organizationId: z.uuid() }))
  @ApiErrorResponse(404, 'Token inválido ou convite de outro e-mail.')
  accept(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(acceptInviteSchema)) input: { token: string },
  ): Promise<{ organizationId: string }> {
    return this.invites.accept(user, input.token);
  }
}
