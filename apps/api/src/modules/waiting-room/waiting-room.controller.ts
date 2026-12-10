import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { queueStatusSchema, type QueueStatusDto } from '@meurole/contracts';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import { ApiZodResponse } from '../../platform/http/zod.js';
import { RateLimit } from '../../platform/rate-limit/rate-limit.decorator.js';
import { WaitingRoomService } from './waiting-room.service.js';

@ApiTags('waiting room')
@ApiBearerAuth()
@Controller('sessions/:sessionId/queue')
export class WaitingRoomController {
  constructor(private readonly waitingRoom: WaitingRoomService) {}

  @Post()
  @RateLimit({ name: 'queue-join', limit: 20, windowSeconds: 60 })
  @ApiZodResponse(
    201,
    queueStatusSchema,
    'Entra na fila (idempotente). Quando admitido, devolve o token exigido no checkout.',
  )
  join(
    @CurrentUser() user: AuthUser,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<QueueStatusDto> {
    return this.waitingRoom.join(user, sessionId);
  }

  @Get()
  @ApiZodResponse(200, queueStatusSchema, 'Posição na fila ou token de admissão.')
  status(
    @CurrentUser() user: AuthUser,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<QueueStatusDto> {
    return this.waitingRoom.status(user, sessionId);
  }
}
