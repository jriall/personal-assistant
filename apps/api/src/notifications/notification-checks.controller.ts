import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { NotificationChecksGuard } from './notification-checks.guard.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Called by Cloud Scheduler every hour. Public only so that it does not need a
 * session, which a schedule cannot have: its own guard decides who may use it.
 * It takes no input and returns nothing, and is not in the OpenAPI spec because
 * no app uses it.
 */
@Public()
@UseGuards(NotificationChecksGuard)
@ApiExcludeController()
@Controller('notification-checks')
export class NotificationChecksController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post()
  @HttpCode(204)
  check(): Promise<void> {
    return this.notifications.check();
  }
}
