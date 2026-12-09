import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  createOrganizationSchema,
  myOrganizationSchema,
  organizationSchema,
  updateOrganizationSchema,
  type CreateOrganizationInput,
  type MyOrganizationDto,
  type OrganizationDto,
  type UpdateOrganizationInput,
} from '@meurole/contracts';
import { z } from 'zod';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { ApiZodBody, ApiZodResponse, ZodValidationPipe } from '../../platform/http/zod.js';
import {
  ALL_ROLES,
  CurrentOrganization,
  MANAGER_ROLES,
  OrganizationRoute,
  type OrganizationAccess,
} from './organization-access.js';
import { OrganizationsService } from './organizations.service.js';

@ApiTags('organizations')
@ApiBearerAuth()
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  @ApiZodBody(createOrganizationSchema)
  @ApiZodResponse(201, myOrganizationSchema, 'Empresa criada; quem cria vira owner.')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createOrganizationSchema)) input: CreateOrganizationInput,
  ): Promise<MyOrganizationDto> {
    return this.organizations.create(user, input);
  }

  @Get()
  @ApiZodResponse(200, z.array(myOrganizationSchema), 'Empresas das quais o usuário é membro.')
  listMine(@CurrentUser() user: AuthUser): Promise<MyOrganizationDto[]> {
    return this.organizations.listMine(user);
  }

  @Get(':organizationId')
  @OrganizationRoute(...ALL_ROLES)
  @ApiZodResponse(200, organizationSchema)
  get(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
  ): Promise<OrganizationDto> {
    return this.organizations.get(user, access.organizationId);
  }

  @Patch(':organizationId')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(updateOrganizationSchema)
  @ApiZodResponse(200, organizationSchema)
  update(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Body(new ZodValidationPipe(updateOrganizationSchema)) input: UpdateOrganizationInput,
  ): Promise<OrganizationDto> {
    return this.organizations.update(user, access.organizationId, input);
  }
}
