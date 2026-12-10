import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import {
  coverImageTypes,
  createEventSchema,
  eventDetailSchema,
  eventSummarySchema,
  updateEventSchema,
  type CreateEventInput,
  type EventDetailDto,
  type EventSummaryDto,
  type UpdateEventInput,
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
  ALL_ROLES,
  CurrentOrganization,
  MANAGER_ROLES,
  OrganizationRoute,
  type OrganizationAccess,
} from '../organizations/organization-access.js';
import { EventsService } from './events.service.js';

@ApiTags('organization catalog')
@ApiBearerAuth()
@Controller('organizations/:organizationId/events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(createEventSchema)
  @ApiZodResponse(201, eventDetailSchema, 'Evento criado como rascunho.')
  create(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Body(new ZodValidationPipe(createEventSchema)) input: CreateEventInput,
  ): Promise<EventDetailDto> {
    return this.events.create(user, access, input);
  }

  @Get()
  @OrganizationRoute(...ALL_ROLES)
  @ApiZodResponse(200, z.array(eventSummarySchema))
  list(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
  ): Promise<EventSummaryDto[]> {
    return this.events.list(user, access);
  }

  @Get(':eventId')
  @OrganizationRoute(...ALL_ROLES)
  @ApiZodResponse(200, eventDetailSchema, 'Evento com sessões, tipos, lotes e janelas de venda.')
  detail(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventDetailDto> {
    return this.events.detail(user, access, eventId);
  }

  @Patch(':eventId')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(updateEventSchema)
  @ApiZodResponse(200, eventDetailSchema)
  update(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body(new ZodValidationPipe(updateEventSchema)) input: UpdateEventInput,
  ): Promise<EventDetailDto> {
    return this.events.update(user, access, eventId, input);
  }

  @Put(':eventId/cover')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiConsumes(...coverImageTypes)
  @ApiBody({ schema: { type: 'string', format: 'binary' }, description: 'A imagem, até 5 MB.' })
  @ApiZodResponse(200, eventDetailSchema, 'Flier trocado.')
  @ApiErrorResponse(422, 'Não é JPG, PNG nem WebP (invalid_image).')
  @ApiErrorResponse(503, 'Storage não configurado na API (storage_not_configured).')
  setCover(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() image: unknown,
  ): Promise<EventDetailDto> {
    return this.events.setCover(
      user,
      access,
      eventId,
      Buffer.isBuffer(image) ? image : Buffer.alloc(0),
    );
  }

  @Delete(':eventId/cover')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodResponse(200, eventDetailSchema, 'Flier removido.')
  removeCover(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventDetailDto> {
    return this.events.removeCover(user, access, eventId);
  }

  @Put(':eventId/banner')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiConsumes(...coverImageTypes)
  @ApiBody({
    schema: { type: 'string', format: 'binary' },
    description: 'A imagem horizontal (sugestão: 1920x720), até 5 MB.',
  })
  @ApiZodResponse(200, eventDetailSchema, 'Banner trocado.')
  @ApiErrorResponse(422, 'Não é JPG, PNG nem WebP (invalid_image).')
  @ApiErrorResponse(503, 'Storage não configurado na API (storage_not_configured).')
  setBanner(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() image: unknown,
  ): Promise<EventDetailDto> {
    return this.events.setBanner(
      user,
      access,
      eventId,
      Buffer.isBuffer(image) ? image : Buffer.alloc(0),
    );
  }

  @Delete(':eventId/banner')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodResponse(200, eventDetailSchema, 'Banner removido.')
  removeBanner(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventDetailDto> {
    return this.events.removeBanner(user, access, eventId);
  }

  @Post(':eventId/publish')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodResponse(201, eventDetailSchema)
  @ApiErrorResponse(
    422,
    'Faltam sessão, tipo, lote ou janela (event_not_ready, com details.problems).',
  )
  publish(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventDetailDto> {
    return this.events.publish(user, access, eventId);
  }

  @Post(':eventId/cancel')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodResponse(201, eventDetailSchema)
  cancel(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<EventDetailDto> {
    return this.events.cancel(user, access, eventId);
  }
}
