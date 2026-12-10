import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  accountDeletionSchema,
  dataExportSchema,
  requestAccountDeletionSchema,
  type AccountDeletionDto,
  type DataExport,
  type RequestAccountDeletionInput,
} from '@meurole/contracts';
import { CurrentUser } from '../../platform/auth/decorators.js';
import type { AuthUser } from '../../platform/auth/jwt-verifier.js';
import {
  ApiErrorResponse,
  ApiZodBody,
  ApiZodResponse,
  ZodValidationPipe,
} from '../../platform/http/zod.js';
import { PrivacyService } from './privacy.service.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class PrivacyController {
  constructor(private readonly privacy: PrivacyService) {}

  @Get('data-export')
  @ApiZodResponse(
    200,
    dataExportSchema,
    'Todos os dados da pessoa, para portabilidade (LGPD, art. 18, V).',
  )
  exportData(@CurrentUser() user: AuthUser): Promise<DataExport> {
    return this.privacy.exportData(user);
  }

  @Post('deletion')
  @HttpCode(200)
  @ApiZodBody(requestAccountDeletionSchema)
  @ApiZodResponse(
    200,
    accountDeletionSchema,
    'Apaga os dados pessoais e mantém os registros fiscais.',
  )
  @ApiErrorResponse(
    409,
    'Algo ainda depende da conta: empresa sem outro proprietário, ingresso futuro, pedido ou reembolso em andamento.',
  )
  @ApiErrorResponse(422, 'O e-mail digitado não confere (deletion_confirmation_mismatch).')
  deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(requestAccountDeletionSchema)) input: RequestAccountDeletionInput,
  ): Promise<AccountDeletionDto> {
    return this.privacy.deleteAccount(user, input);
  }
}
