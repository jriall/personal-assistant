import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { Task } from '../tasks/task.dto.js';
import { DismissNotifications, NotificationList } from './notification.dto.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('notifications')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  // Never a page, because the apps show how many there are.
  @Get()
  @ApiOperation({
    summary: 'List every notification not yet dismissed, the newest first',
  })
  @ApiOkResponse({ type: NotificationList })
  list(@CurrentSession() { userId, user }: Session): Promise<NotificationList> {
    return this.notifications.list(userId, user.timeZone);
  }

  @Post('dismiss')
  @HttpCode(204)
  @ApiOperation({ summary: 'Dismiss notifications for good' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  dismiss(
    @CurrentSession() { userId }: Session,
    @Body() { ids }: DismissNotifications,
  ): Promise<void> {
    return this.notifications.dismiss(userId, ids);
  }

  @Post(':id/task')
  @ApiOperation({
    summary: 'Add the task that a notification suggests, and dismiss it',
    description: 'The task is in Next, without a due date.',
  })
  @ApiCreatedResponse({ type: Task })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  addTask(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Task> {
    return this.notifications.addTask(userId, user.timeZone, id);
  }
}
