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
  Birthday,
  BirthdayList,
  CreateBirthday,
  UpdateBirthday,
  ListBirthdays,
} from './birthday.dto.js';
import { BirthdaysService } from './birthdays.service.js';

@ApiTags('birthdays')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('birthdays')
export class BirthdaysController {
  constructor(private readonly birthdays: BirthdaysService) {}

  @Post()
  @ApiOperation({ summary: 'Create a birthday' })
  @ApiCreatedResponse({ type: Birthday })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  create(
    @CurrentSession() { userId, user }: Session,
    @Body() input: CreateBirthday,
  ): Promise<Birthday> {
    return this.birthdays.create(userId, user.timeZone, input);
  }

  @Get()
  @ApiOperation({
    summary: 'List birthdays, the soonest first unless sorted',
  })
  @ApiOkResponse({ type: BirthdayList })
  @ApiBadRequestResponse({ type: ApiError })
  list(
    @CurrentSession() { userId, user }: Session,
    @Query() query: ListBirthdays,
  ): Promise<BirthdayList> {
    return this.birthdays.list(userId, user.timeZone, query);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a birthday' })
  @ApiOkResponse({ type: Birthday })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateBirthday,
  ): Promise<Birthday> {
    return this.birthdays.update(userId, user.timeZone, id, input);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Archive a birthday',
  })
  @ApiOkResponse({ type: Birthday })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Birthday> {
    return this.birthdays.archive(userId, user.timeZone, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore an archived birthday' })
  @ApiOkResponse({ type: Birthday })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Birthday> {
    return this.birthdays.restore(userId, user.timeZone, id);
  }
}
