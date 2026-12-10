import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { readinessSchema, type Readiness } from '@meurole/contracts';
import type { FastifyReply } from 'fastify';
import { Public } from '../auth/decorators.js';
import { DbService } from '../db/db.service.js';
import { apiSchema } from '../http/zod.js';
import { SkipRateLimit } from '../rate-limit/rate-limit.decorator.js';
import { RedisService } from '../redis/redis.module.js';

@ApiTags('health')
@Public()
@SkipRateLimit()
@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DbService,
    private readonly redis: RedisService,
  ) {}

  @Get('live')
  @ApiOkResponse({ description: 'Processo no ar.' })
  live(): { status: 'up' } {
    return { status: 'up' };
  }

  @Get('ready')
  @ApiOkResponse({
    description: 'Banco respondendo e Redis respondendo ou desligado (sem REDIS_URL).',
    schema: apiSchema(readinessSchema),
  })
  @ApiServiceUnavailableResponse({
    description: 'Alguma dependência fora.',
    schema: apiSchema(readinessSchema),
  })
  async ready(@Res({ passthrough: true }) reply: FastifyReply): Promise<Readiness> {
    const [database, redis] = await Promise.all([this.db.ping(), this.redis.status()]);
    const allDependenciesUp = database && redis !== 'down';
    reply.status(allDependenciesUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: allDependenciesUp ? 'up' : 'down',
      checks: { database: database ? 'up' : 'down', redis },
    };
  }
}
