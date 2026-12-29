import { Module } from '@nestjs/common';
import { BirthdaysController } from './birthdays.controller.js';
import { BirthdaysService } from './birthdays.service.js';

@Module({
  controllers: [BirthdaysController],
  providers: [BirthdaysService],
  exports: [BirthdaysService],
})
export class BirthdaysModule {}
