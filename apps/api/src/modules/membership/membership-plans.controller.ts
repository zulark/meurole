import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { membershipPlanListSchema, type MembershipPlanListDto } from '@meurole/contracts';
import { Public } from '../../platform/auth/decorators.js';
import { ApiZodResponse } from '../../platform/http/zod.js';
import { MembershipService } from './membership.service.js';

@ApiTags('membership')
@Public()
@Controller('membership')
export class MembershipPlansController {
  constructor(private readonly membership: MembershipService) {}

  @Get('plans')
  @Header('cache-control', 'public, max-age=300')
  @ApiZodResponse(200, membershipPlanListSchema, 'Planos do Clube Rolezeiro à venda.')
  plans(): Promise<MembershipPlanListDto> {
    return this.membership.listPlans();
  }
}
