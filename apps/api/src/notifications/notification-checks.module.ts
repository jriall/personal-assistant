import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationChecksController } from './notification-checks.controller.js';
import { NotificationsModule } from './notifications.module.js';

/** Only used when a service account is allowed to check. See `app.module.ts`. */
@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [NotificationChecksController],
})
export class NotificationChecksModule {}
