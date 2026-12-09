import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  memberSchema,
  updateMemberRoleSchema,
  type MemberDto,
  type OrganizationRole,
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
import { MembersService } from './members.service.js';
import {
  ALL_ROLES,
  CurrentOrganization,
  MANAGER_ROLES,
  OrganizationRoute,
  type OrganizationAccess,
} from './organization-access.js';

@ApiTags('organizations')
@ApiBearerAuth()
@Controller('organizations/:organizationId/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @OrganizationRoute(...ALL_ROLES)
  @ApiZodResponse(200, z.array(memberSchema))
  list(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
  ): Promise<MemberDto[]> {
    return this.members.list(user, access);
  }

  @Patch(':userId')
  @HttpCode(204)
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(updateMemberRoleSchema)
  @ApiErrorResponse(422, 'A empresa ficaria sem owner (last_owner).')
  async updateRole(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('userId', ParseUUIDPipe) memberUserId: string,
    @Body(new ZodValidationPipe(updateMemberRoleSchema)) input: { role: OrganizationRole },
  ): Promise<void> {
    await this.members.updateRole(user, access, memberUserId, input.role);
  }

  @Delete(':userId')
  @HttpCode(204)
  @OrganizationRoute(...ALL_ROLES)
  @ApiErrorResponse(422, 'A empresa ficaria sem owner (last_owner).')
  async remove(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('userId', ParseUUIDPipe) memberUserId: string,
  ): Promise<void> {
    await this.members.remove(user, access, memberUserId);
  }
}
