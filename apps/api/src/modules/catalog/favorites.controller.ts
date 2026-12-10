import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  publicEventSummarySchema,
  suggestionsQuerySchema,
  type PublicEventSummaryDto,
  type SuggestionsQuery,
} from '@meurole/contracts';
import { z } from 'zod';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { ApiErrorResponse, ApiZodResponse, ZodValidationPipe } from '../../platform/http/zod.js';
import { FavoritesService } from './favorites.service.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class FavoritesController {
  constructor(private readonly favorites: FavoritesService) {}

  @Get('favorites')
  @ApiZodResponse(200, z.array(publicEventSummarySchema), 'Eventos salvos, os próximos primeiro.')
  list(@CurrentUser() user: AuthUser): Promise<PublicEventSummaryDto[]> {
    return this.favorites.list(user);
  }

  @Put('favorites/:eventId')
  @HttpCode(204)
  @ApiErrorResponse(404, 'Evento inexistente ou não publicado (event_not_found).')
  add(
    @CurrentUser() user: AuthUser,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<void> {
    return this.favorites.add(user, eventId);
  }

  @Delete('favorites/:eventId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('eventId', ParseUUIDPipe) eventId: string,
  ): Promise<void> {
    return this.favorites.remove(user, eventId);
  }

  @Get('suggestions')
  @ApiQuery({ name: 'city', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiZodResponse(
    200,
    z.array(publicEventSummarySchema),
    'Sugestões pelas categorias que a pessoa salvou ou comprou; sem histórico, os mais vendidos.',
  )
  suggestions(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(suggestionsQuerySchema)) query: SuggestionsQuery,
  ): Promise<PublicEventSummaryDto[]> {
    return this.favorites.suggestions(user, query);
  }
}
