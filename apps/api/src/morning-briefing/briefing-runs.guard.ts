import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleService } from '../auth/google.service.js';
import { SchedulerGuard } from '../auth/scheduler.guard.js';
import type { Env } from '../config/env.js';

@Injectable()
export class BriefingRunsGuard extends SchedulerGuard {
  constructor(google: GoogleService, config: ConfigService<Env, true>) {
    super(google, config, 'MORNING_BRIEFING_ACCOUNT', '/morning-briefing/runs');
  }
}
