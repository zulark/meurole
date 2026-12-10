import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  consentRecordSchema,
  meSchema,
  recordConsentsSchema,
  updateProfileSchema,
  type ConsentRecordDto,
  type Me,
  type RecordConsentsInput,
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

  @Post('consents')
  @ApiZodBody(recordConsentsSchema)
  @ApiZodResponse(
    201,
    meSchema,
    'Registra aceite dos termos e da política, ou dá/retira o consentimento de marketing.',
  )
  @ApiErrorResponse(409, 'A versão aceita não é a vigente (legal_version_outdated).')
  @ApiErrorResponse(422, 'Termos ou política recusados com a conta ativa (consent_not_revocable).')
  recordConsents(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(recordConsentsSchema)) input: RecordConsentsInput,
  ): Promise<Me> {
    return this.identity.recordConsents(user, input);
  }

  @Get('consents')
  @ApiZodResponse(
    200,
    consentRecordSchema.array(),
    'Histórico de aceites e consentimentos, do mais recente ao mais antigo.',
  )
  listConsents(@CurrentUser() user: AuthUser): Promise<ConsentRecordDto[]> {
    return this.identity.listConsents(user);
  }
}
