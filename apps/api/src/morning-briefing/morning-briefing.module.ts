import { Module } from '@nestjs/common';
import { BirthdaysModule } from '../birthdays/birthdays.module.js';
import { CalendarModule } from '../calendar/calendar.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { BriefingWriter } from './briefing-writer.js';
import { MorningBriefingController } from './morning-briefing.controller.js';
import { MorningBriefingService } from './morning-briefing.service.js';

@Module({
  imports: [BirthdaysModule, CalendarModule, TasksModule],
  controllers: [MorningBriefingController],
  providers: [BriefingWriter, MorningBriefingService],
  exports: [MorningBriefingService],
})
export class MorningBriefingModule {}
