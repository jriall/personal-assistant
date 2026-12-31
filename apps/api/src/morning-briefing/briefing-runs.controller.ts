import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { BriefingRunsGuard } from './briefing-runs.guard.js';
import { MorningBriefingService } from './morning-briefing.service.js';

/**
 * Called by Cloud Scheduler at 05:00. Public only so that it does not need a
 * session, which a schedule cannot have: its own guard decides who may use it.
 * It takes no input and returns nothing, and is not in the OpenAPI spec because
 * no app uses it. It succeeds even if there is no briefing, because the first
 * visit tries again.
 */
@Public()
@UseGuards(BriefingRunsGuard)
@ApiExcludeController()
@Controller('morning-briefing/runs')
export class BriefingRunsController {
  constructor(private readonly briefing: MorningBriefingService) {}

  @Post()
  @HttpCode(204)
  run(): Promise<void> {
    return this.briefing.writeForEveryone();
  }
}
