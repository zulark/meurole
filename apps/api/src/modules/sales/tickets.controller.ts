import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ticketCodeSchema,
  ticketSchema,
  type TicketCodeDto,
  type TicketDto,
} from '@meurole/contracts';
import { z } from 'zod';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { ApiZodResponse } from '../../platform/http/zod.js';
import { TicketsService } from './tickets.service.js';

@ApiTags('tickets')
@ApiBearerAuth()
@Controller('me/tickets')
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  @ApiZodResponse(200, z.array(ticketSchema))
  listMine(@CurrentUser() user: AuthUser): Promise<TicketDto[]> {
    return this.tickets.listMine(user);
  }

  @Get(':ticketId')
  @ApiZodResponse(200, ticketSchema)
  get(
    @CurrentUser() user: AuthUser,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
  ): Promise<TicketDto> {
    return this.tickets.get(user, ticketId);
  }

  @Get(':ticketId/code')
  @ApiZodResponse(200, ticketCodeSchema, 'Conteúdo do QR; muda a cada 30 segundos.')
  code(
    @CurrentUser() user: AuthUser,
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
  ): Promise<TicketCodeDto> {
    return this.tickets.currentCode(user, ticketId);
  }
}
