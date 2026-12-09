import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  meSchema,
  updateProfileSchema,
  type Me,
  type UpdateProfileInput,
} from '@meurole/contracts';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import {
  ApiErrorResponse,
  ApiZodBody,
  ApiZodResponse,
  ZodValidationPipe,
} from '../../platform/http/zod.js';
import { IdentityService } from './identity.service.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly identity: IdentityService) {}

  @Get()
  @ApiZodResponse(200, meSchema, 'Usuário autenticado e seu perfil (null se ainda não preenchido).')
  me(@CurrentUser() user: AuthUser): Promise<Me> {
    return this.identity.getMe(user);
  }

  @Put('profile')
  @ApiZodBody(updateProfileSchema)
  @ApiZodResponse(200, meSchema)
  @ApiErrorResponse(409, 'CPF já vinculado a outra conta (cpf_already_registered).')
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) input: UpdateProfileInput,
  ): Promise<Me> {
    return this.identity.updateProfile(user, input);
  }
}
