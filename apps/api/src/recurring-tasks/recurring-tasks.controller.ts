import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import {
  ArchiveRecurringTask,
  CreateRecurringTask,
  ListRecurringTasks,
  PreviewDates,
  RecurringDates,
  RecurringTask,
  RecurringTaskList,
  StartRecurringTask,
  UpdateRecurringTask,
} from './recurring-task.dto.js';
import { RecurringTasksService } from './recurring-tasks.service.js';

@ApiTags('recurring-tasks')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('recurring-tasks')
export class RecurringTasksController {
  constructor(private readonly recurringTasks: RecurringTasksService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a recurring task, or make an existing task repeat',
  })
  @ApiCreatedResponse({ type: RecurringTask })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  create(
    @CurrentSession() { userId, user }: Session,
    @Body() input: CreateRecurringTask,
  ): Promise<RecurringTask> {
    return this.recurringTasks.create(userId, user.timeZone, input);
  }

  @Get()
  @ApiOperation({
    summary: 'List recurring tasks',
    description:
      'The next due first. Those with nothing open, such as paused ones, are last.',
  })
  @ApiOkResponse({ type: RecurringTaskList })
  @ApiBadRequestResponse({ type: ApiError })
  list(
    @CurrentSession() { userId, user }: Session,
    @Query() query: ListRecurringTasks,
  ): Promise<RecurringTaskList> {
    return this.recurringTasks.list(userId, user.timeZone, query);
  }

  // Before `:id`, which would otherwise take it for an ID.
  @Get('dates')
  @ApiOperation({
    summary: 'Preview the dates of a new schedule, or of a change to one',
  })
  @ApiOkResponse({ type: RecurringDates })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  previewDates(
    @CurrentSession() { userId, user }: Session,
    @Query() query: PreviewDates,
  ): Promise<RecurringDates> {
    return this.recurringTasks.previewDates(userId, user.timeZone, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a recurring task, even if it has stopped' })
  @ApiOkResponse({ type: RecurringTask })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  get(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecurringTask> {
    return this.recurringTasks.get(userId, user.timeZone, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a recurring task and its upcoming task' })
  @ApiOkResponse({ type: RecurringTask })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateRecurringTask,
  ): Promise<RecurringTask> {
    return this.recurringTasks.update(userId, user.timeZone, id, input);
  }

  @Post(':id/pause')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pause a recurring task, which hides the open one' })
  @ApiOkResponse({ type: RecurringTask })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  pause(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecurringTask> {
    return this.recurringTasks.pause(userId, user.timeZone, id);
  }

  @Post(':id/resume')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resume a paused recurring task' })
  @ApiBody({ type: StartRecurringTask, required: false })
  @ApiOkResponse({ type: RecurringTask })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  resume(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input?: StartRecurringTask,
  ): Promise<RecurringTask> {
    return this.recurringTasks.resume(userId, user.timeZone, id, input);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Stop a recurring task, so that nothing follows the open one',
  })
  @ApiBody({ type: ArchiveRecurringTask, required: false })
  @ApiOkResponse({ type: RecurringTask })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input?: ArchiveRecurringTask,
  ): Promise<RecurringTask> {
    return this.recurringTasks.archive(userId, user.timeZone, id, input);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Start a stopped recurring task again' })
  @ApiBody({ type: StartRecurringTask, required: false })
  @ApiOkResponse({ type: RecurringTask })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input?: StartRecurringTask,
  ): Promise<RecurringTask> {
    return this.recurringTasks.restore(userId, user.timeZone, id, input);
  }
}
