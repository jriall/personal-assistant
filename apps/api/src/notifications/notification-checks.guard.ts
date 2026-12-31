import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleService } from '../auth/google.service.js';
import { SchedulerGuard } from '../auth/scheduler.guard.js';
import type { Env } from '../config/env.js';

@Injectable()
export class NotificationChecksGuard extends SchedulerGuard {
  constructor(google: GoogleService, config: ConfigService<Env, true>) {
    super(
      google,
      config,
      'NOTIFICATION_CHECKS_ACCOUNT',
      '/notification-checks',
    );
  }
}
