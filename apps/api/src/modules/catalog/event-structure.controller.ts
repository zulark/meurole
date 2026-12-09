import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  addAccessCodesSchema,
  addAccessListEntriesSchema,
  createLotSchema,
  createSalesWindowSchema,
  createSessionSchema,
  createTicketTypeSchema,
  lotSchema,
  salesWindowSchema,
  sessionSchema,
  ticketTypeSchema,
  updateLotSchema,
  updateSalesWindowSchema,
  updateSessionSchema,
  updateTicketTypeSchema,
  type AddAccessCodesInput,
  type AddAccessListEntriesInput,
  type CreateLotInput,
  type CreateSalesWindowInput,
  type CreateSessionInput,
  type CreateTicketTypeInput,
  type LotDto,
  type SalesWindowDto,
  type SessionDto,
  type TicketTypeDto,
  type UpdateLotInput,
  type UpdateSalesWindowInput,
  type UpdateSessionInput,
  type UpdateTicketTypeInput,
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
  MANAGER_ROLES,
  OrganizationRoute,
  type OrganizationAccess,
} from '../organizations/organization-access.js';
import { SalesWindowsService } from './sales-windows.service.js';
import { SessionsService } from './sessions.service.js';
import { TicketTypesService } from './ticket-types.service.js';

// Estrutura de venda de um evento: sessão → tipos de ingresso → lotes, e janelas de venda por sessão.
@ApiTags('organization catalog')
@ApiBearerAuth()
@Controller('organizations/:organizationId')
export class EventStructureController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly ticketTypes: TicketTypesService,
    private readonly salesWindows: SalesWindowsService,
  ) {}

  @Post('events/:eventId/sessions')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(createSessionSchema)
  @ApiZodResponse(201, sessionSchema)
  createSession(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body(new ZodValidationPipe(createSessionSchema)) input: CreateSessionInput,
  ): Promise<SessionDto> {
    return this.sessions.create(user, access, eventId, input);
  }

  @Patch('sessions/:sessionId')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(updateSessionSchema)
  @ApiZodResponse(200, sessionSchema)
  updateSession(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body(new ZodValidationPipe(updateSessionSchema)) input: UpdateSessionInput,
  ): Promise<SessionDto> {
    return this.sessions.update(user, access, sessionId, input);
  }

  @Post('sessions/:sessionId/cancel')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodResponse(201, sessionSchema)
  cancelSession(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<SessionDto> {
    return this.sessions.cancel(user, access, sessionId);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(204)
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiErrorResponse(409, 'Sessão com vendas (session_has_sales); use o cancelamento.')
  async removeSession(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    await this.sessions.remove(user, access, sessionId);
  }

  @Post('sessions/:sessionId/ticket-types')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(createTicketTypeSchema)
  @ApiZodResponse(201, ticketTypeSchema)
  createTicketType(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body(new ZodValidationPipe(createTicketTypeSchema)) input: CreateTicketTypeInput,
  ): Promise<TicketTypeDto> {
    return this.ticketTypes.create(user, access, sessionId, input);
  }

  @Patch('ticket-types/:ticketTypeId')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(updateTicketTypeSchema)
  @ApiZodResponse(200, ticketTypeSchema)
  updateTicketType(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('ticketTypeId', ParseUUIDPipe) ticketTypeId: string,
    @Body(new ZodValidationPipe(updateTicketTypeSchema)) input: UpdateTicketTypeInput,
  ): Promise<TicketTypeDto> {
    return this.ticketTypes.update(user, access, ticketTypeId, input);
  }

  @Delete('ticket-types/:ticketTypeId')
  @HttpCode(204)
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiErrorResponse(409, 'Tipo com vendas (ticket_type_has_sales); oculte-o.')
  async removeTicketType(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('ticketTypeId', ParseUUIDPipe) ticketTypeId: string,
  ): Promise<void> {
    await this.ticketTypes.remove(user, access, ticketTypeId);
  }

  @Post('ticket-types/:ticketTypeId/lots')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(createLotSchema)
  @ApiZodResponse(201, lotSchema, 'Lote criado no fim da fila (sequence = último + 1).')
  createLot(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('ticketTypeId', ParseUUIDPipe) ticketTypeId: string,
    @Body(new ZodValidationPipe(createLotSchema)) input: CreateLotInput,
  ): Promise<LotDto> {
    return this.ticketTypes.createLot(user, access, ticketTypeId, input);
  }

  @Patch('lots/:lotId')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(updateLotSchema)
  @ApiZodResponse(200, lotSchema)
  @ApiErrorResponse(422, 'Quantidade abaixo do vendido + reservado (lot_quantity_below_sold).')
  updateLot(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('lotId', ParseUUIDPipe) lotId: string,
    @Body(new ZodValidationPipe(updateLotSchema)) input: UpdateLotInput,
  ): Promise<LotDto> {
    return this.ticketTypes.updateLot(user, access, lotId, input);
  }

  @Delete('lots/:lotId')
  @HttpCode(204)
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiErrorResponse(409, 'Lote com vendas ou reservas (lot_has_sales).')
  async removeLot(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('lotId', ParseUUIDPipe) lotId: string,
  ): Promise<void> {
    await this.ticketTypes.removeLot(user, access, lotId);
  }

  @Post('sessions/:sessionId/sales-windows')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(createSalesWindowSchema)
  @ApiZodResponse(
    201,
    salesWindowSchema,
    'public = venda aberta; code = pré-venda por código; list = pré-venda por lista.',
  )
  createSalesWindow(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body(new ZodValidationPipe(createSalesWindowSchema)) input: CreateSalesWindowInput,
  ): Promise<SalesWindowDto> {
    return this.salesWindows.create(user, access, sessionId, input);
  }

  @Patch('sales-windows/:salesWindowId')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(updateSalesWindowSchema)
  @ApiZodResponse(200, salesWindowSchema)
  updateSalesWindow(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('salesWindowId', ParseUUIDPipe) salesWindowId: string,
    @Body(new ZodValidationPipe(updateSalesWindowSchema)) input: UpdateSalesWindowInput,
  ): Promise<SalesWindowDto> {
    return this.salesWindows.update(user, access, salesWindowId, input);
  }

  @Delete('sales-windows/:salesWindowId')
  @HttpCode(204)
  @OrganizationRoute(...MANAGER_ROLES)
  async removeSalesWindow(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('salesWindowId', ParseUUIDPipe) salesWindowId: string,
  ): Promise<void> {
    await this.salesWindows.remove(user, access, salesWindowId);
  }

  @Post('sales-windows/:salesWindowId/access-codes')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(addAccessCodesSchema)
  @ApiZodResponse(
    201,
    salesWindowSchema,
    'Códigos guardados só como hash; repetidos são ignorados.',
  )
  addAccessCodes(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('salesWindowId', ParseUUIDPipe) salesWindowId: string,
    @Body(new ZodValidationPipe(addAccessCodesSchema)) input: AddAccessCodesInput,
  ): Promise<SalesWindowDto> {
    return this.salesWindows.addAccessCodes(user, access, salesWindowId, input);
  }

  @Post('sales-windows/:salesWindowId/access-list')
  @OrganizationRoute(...MANAGER_ROLES)
  @ApiZodBody(addAccessListEntriesSchema)
  @ApiZodResponse(
    201,
    salesWindowSchema,
    'CPFs/e-mails guardados só como hash; repetidos são ignorados.',
  )
  addAccessListEntries(
    @CurrentUser() user: AuthUser,
    @CurrentOrganization() access: OrganizationAccess,
    @Param('salesWindowId', ParseUUIDPipe) salesWindowId: string,
    @Body(new ZodValidationPipe(addAccessListEntriesSchema)) input: AddAccessListEntriesInput,
  ): Promise<SalesWindowDto> {
    return this.salesWindows.addAccessListEntries(user, access, salesWindowId, input);
  }
}
