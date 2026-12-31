import { Module } from '@nestjs/common';
import { PushAddressController } from './push-address.controller.js';
import { PushService } from './push.service.js';

@Module({
  controllers: [PushAddressController],
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
