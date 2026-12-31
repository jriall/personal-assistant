import { Module } from '@nestjs/common';
import { CalendarController } from './calendar.controller.js';
import { CalendarService, GOOGLE_CALENDAR } from './calendar.service.js';
import { GOOGLE } from './google-calendar.js';

@Module({
  controllers: [CalendarController],
  providers: [CalendarService, { provide: GOOGLE_CALENDAR, useValue: GOOGLE }],
  exports: [CalendarService],
})
export class CalendarModule {}
