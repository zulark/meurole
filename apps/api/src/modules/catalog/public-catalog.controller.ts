import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  catalogCitySchema,
  catalogDaySchema,
  catalogDaysQuerySchema,
  paginatedSchema,
  eventReferenceSchema,
  publicEventDetailSchema,
  publicOrganizerSchema,
  publicEventsQuerySchema,
  publicEventSummarySchema,
  type CatalogCityDto,
  type CatalogDayDto,
  type CatalogDaysQuery,
  type PublicEventDetailDto,
  type PublicEventsQuery,
  type PublicOrganizerDto,
} from '@meurole/contracts';
import { z } from 'zod';
import { Public } from '../../platform/auth/decorators.js';
import { ApiErrorResponse, ApiZodResponse, ZodValidationPipe } from '../../platform/http/zod.js';
import { PublicCatalogService } from './public-catalog.service.js';

@ApiTags('catalog')
@Public()
@Controller('catalog')
export class PublicCatalogController {
  constructor(private readonly catalog: PublicCatalogService) {}

  @Get('events')
  @ApiQuery({ name: 'city', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'state', required: false, description: 'UF, para desempatar cidades.' })
  @ApiQuery({ name: 'search', required: false, description: 'Busca no título.' })
  @ApiQuery({
    name: 'sort',
    required: false,
    schema: { type: 'string', enum: ['date', 'popular'], default: 'date' },
  })
  @ApiQuery({ name: 'from', required: false, description: 'ISO 8601; padrão: agora.' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO 8601.' })
  @ApiQuery({ name: 'page', required: false, schema: { type: 'integer', default: 1 } })
  @ApiQuery({
    name: 'pageSize',
    required: false,
    schema: { type: 'integer', default: 20, maximum: 50 },
  })
  @ApiZodResponse(
    200,
    paginatedSchema(publicEventSummarySchema),
    'Eventos publicados com sessões futuras.',
  )
  listEvents(@Query(new ZodValidationPipe(publicEventsQuerySchema)) query: PublicEventsQuery) {
    return this.catalog.listEvents(query);
  }

  @Get('cities')
  @ApiZodResponse(200, z.array(catalogCitySchema), 'Cidades com eventos à venda.')
  listCities(): Promise<CatalogCityDto[]> {
    return this.catalog.listCities();
  }

  @Get('days')
  @ApiQuery({ name: 'city', required: false })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'from', required: false, description: 'ISO 8601; padrão: agora.' })
  @ApiQuery({ name: 'to', required: false, description: 'ISO 8601; padrão: 60 dias depois.' })
  @ApiZodResponse(
    200,
    z.array(catalogDaySchema),
    'Dias com eventos (linha do tempo), no fuso de cada evento.',
  )
  listDays(
    @Query(new ZodValidationPipe(catalogDaysQuerySchema)) query: CatalogDaysQuery,
  ): Promise<CatalogDayDto[]> {
    return this.catalog.listDays(query);
  }

  @Get('events/:eventReference')
  @ApiParam({
    name: 'eventReference',
    description: 'Slug do evento (ou o UUID, para links antigos).',
  })
  @ApiZodResponse(200, publicEventDetailSchema)
  @ApiErrorResponse(404, 'Evento inexistente ou não publicado (event_not_found).')
  eventDetail(
    @Param('eventReference', new ZodValidationPipe(eventReferenceSchema)) reference: string,
  ): Promise<PublicEventDetailDto> {
    return this.catalog.eventDetail(reference);
  }

  @Get('organizers/:slug')
  @ApiZodResponse(200, publicOrganizerSchema)
  @ApiErrorResponse(404, 'Produtora inexistente ou suspensa (organizer_not_found).')
  organizer(
    @Param('slug', new ZodValidationPipe(z.string().regex(/^[a-z0-9-]{1,80}$/))) slug: string,
  ): Promise<PublicOrganizerDto> {
    return this.catalog.organizer(slug);
  }
}
