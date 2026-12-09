import { Module } from '@nestjs/common';
import { AdmissionTokens } from './admission-token.js';
import { WaitingRoomService } from './waiting-room.service.js';

@Module({
  providers: [AdmissionTokens, WaitingRoomService],
  exports: [AdmissionTokens, WaitingRoomService],
})
export class WaitingRoomModule {}
