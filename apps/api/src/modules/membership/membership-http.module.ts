import { Module } from '@nestjs/common';
import { MembershipPlansController } from './membership-plans.controller.js';
import { MembershipWebhooksController } from './membership-webhooks.controller.js';
import { MembershipModule } from './membership.module.js';
import { MyMembershipController } from './my-membership.controller.js';

@Module({
  imports: [MembershipModule],
  controllers: [MembershipPlansController, MyMembershipController, MembershipWebhooksController],
})
export class MembershipHttpModule {}
