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
  CreateHabit,
  Habit,
  HabitList,
  ListHabits,
  UpdateHabit,
} from './habit.dto.js';
import { HabitsService } from './habits.service.js';

@ApiTags('habits')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('habits')
export class HabitsController {
  constructor(private readonly habits: HabitsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a habit, which starts today' })
  @ApiCreatedResponse({ type: Habit })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  create(
    @CurrentSession() { userId, user }: Session,
    @Body() input: CreateHabit,
  ): Promise<Habit> {
    return this.habits.create(userId, user.timeZone, input);
  }

  @Get()
  @ApiOperation({
    summary: 'List habits',
    description:
      'Daily habits first, then weekly and monthly ones, each with the oldest first.',
  })
  @ApiOkResponse({ type: HabitList })
  @ApiBadRequestResponse({ type: ApiError })
  list(
    @CurrentSession() { userId }: Session,
    @Query() query: ListHabits,
  ): Promise<HabitList> {
    return this.habits.list(userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a habit, even if it is archived' })
  @ApiOkResponse({ type: Habit })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  get(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Habit> {
    return this.habits.get(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a habit, without changing past results' })
  @ApiOkResponse({ type: Habit })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateHabit,
  ): Promise<Habit> {
    return this.habits.update(userId, user.timeZone, id, input);
  }

  @Post(':id/pause')
  @HttpCode(200)
  @ApiOperation({ summary: 'Pause a habit from today' })
  @ApiOkResponse({ type: Habit })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  pause(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Habit> {
    return this.habits.pause(userId, user.timeZone, id);
  }

  @Post(':id/resume')
  @HttpCode(200)
  @ApiOperation({ summary: 'Resume a paused habit from today' })
  @ApiOkResponse({ type: Habit })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({ type: ApiError })
  resume(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Habit> {
    return this.habits.resume(userId, user.timeZone, id);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Archive a habit, which counts as paused until it is restored',
  })
  @ApiOkResponse({ type: Habit })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Habit> {
    return this.habits.archive(userId, user.timeZone, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore an archived habit' })
  @ApiOkResponse({ type: Habit })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Habit> {
    return this.habits.restore(userId, user.timeZone, id);
  }
}
