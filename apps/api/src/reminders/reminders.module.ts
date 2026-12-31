import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { HabitsModule } from '../habits/habits.module.js';
import { PushModule } from '../push/push.module.js';
import { ReminderRunsController } from './reminder-runs.controller.js';
import { RemindersService } from './reminders.service.js';

/** Only used when a service account is allowed to run it. See `app.module.ts`. */
@Module({
  imports: [AuthModule, HabitsModule, PushModule],
  controllers: [ReminderRunsController],
  providers: [RemindersService],
})
export class RemindersModule {}
