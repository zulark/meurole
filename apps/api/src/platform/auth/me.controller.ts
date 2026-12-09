import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { authUserSchema } from '@meurole/contracts';
import { apiSchema } from '../http/zod.js';
import { CurrentUser } from './decorators.js';
import type { AuthUser } from './jwt-verifier.js';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  @Get()
  @ApiOkResponse({
    description: 'Usuário autenticado (claims do JWT).',
    schema: apiSchema(authUserSchema),
  })
  @ApiUnauthorizedResponse({
    description: 'Token ausente ou inválido.',
    schema: { $ref: '#/components/schemas/ApiError' },
  })
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
