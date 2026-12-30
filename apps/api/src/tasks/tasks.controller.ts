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
  CountTasks,
  CreateTask,
  ListTasks,
  Task,
  TaskCounts,
  TaskList,
  UpdateTask,
} from './task.dto.js';
import { TasksService } from './tasks.service.js';

@ApiTags('tasks')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post()
  @ApiOperation({ summary: 'Create a task' })
  @ApiCreatedResponse({ type: Task })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiConflictResponse({
    type: ApiError,
    description: 'The ID is already used',
  })
  create(
    @CurrentSession() { userId }: Session,
    @Body() input: CreateTask,
  ): Promise<Task> {
    return this.tasks.create(userId, input);
  }

  @Get()
  @ApiOperation({
    summary:
      'List tasks, optionally sorted and limited to a view, project, area, actions or statuses',
    description:
      'Unless a sort is given, Next is sorted by priority, Scheduled by due date, due soon by due date and then priority, and Completed and done today by most recently finished. Everything else is newest first.',
  })
  @ApiOkResponse({ type: TaskList })
  @ApiBadRequestResponse({ type: ApiError })
  list(
    @CurrentSession() { userId, user }: Session,
    @Query() query: ListTasks,
  ): Promise<TaskList> {
    return this.tasks.list(userId, user.timeZone, query);
  }

  // Before the route of a single item, which would read "counts" as an ID.
  @Get('counts')
  @ApiOperation({
    summary: 'Count the tasks that each choice of each filter would list',
  })
  @ApiOkResponse({ type: TaskCounts })
  @ApiBadRequestResponse({ type: ApiError })
  count(
    @CurrentSession() { userId, user }: Session,
    @Query() query: CountTasks,
  ): Promise<TaskCounts> {
    return this.tasks.count(userId, user.timeZone, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a task, even if it is archived' })
  @ApiOkResponse({ type: Task })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  get(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Task> {
    return this.tasks.get(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a task' })
  @ApiOkResponse({ type: Task })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  update(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateTask,
  ): Promise<Task> {
    return this.tasks.update(userId, user.timeZone, id, input);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Archive a task. One that repeats and is open is also skipped',
  })
  @ApiOkResponse({ type: Task })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Task> {
    return this.tasks.archive(userId, user.timeZone, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Restore an archived task. One that archiving skipped is also reopened, if it can be',
  })
  @ApiOkResponse({ type: Task })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Task> {
    return this.tasks.restore(userId, id);
  }
}
