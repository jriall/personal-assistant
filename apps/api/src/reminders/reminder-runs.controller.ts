import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { ReminderRunsGuard } from './reminder-runs.guard.js';
import { RemindersService } from './reminders.service.js';

/**
 * Called by Cloud Scheduler at 21:00. Public only so that it does not need a
 * session, which a schedule cannot have: its own guard decides who may use it.
 * It takes no input and returns nothing, and is not in the OpenAPI spec because
 * no app uses it.
 */
@Public()
@UseGuards(ReminderRunsGuard)
@ApiExcludeController()
@Controller('reminders/runs')
export class ReminderRunsController {
  constructor(private readonly reminders: RemindersService) {}

  @Post()
  @HttpCode(204)
  run(): Promise<void> {
    return this.reminders.run();
  }
}
