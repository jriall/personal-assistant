import {
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiError } from '../errors/api-error.js';
import { Page, Paging } from '../validation/paging.js';
import type { CurrentSession as RequestSession } from './auth.guard.js';
import { CurrentSession } from './current-session.decorator.js';
import { SessionService } from './session.service.js';

class Session {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null if it was not recorded',
  })
  deviceName: string | null;

  @ApiProperty({ description: 'When the user signed in' })
  createdAt: Date;

  @ApiProperty({ description: 'Up to an hour out of date' })
  lastUsedAt: Date;

  @ApiProperty({ description: 'Whether this request was made with it' })
  isCurrent: boolean;
}

class SessionList extends Page {
  @ApiProperty({ type: [Session] })
  items: Session[];
}

@ApiTags('sessions')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionService) {}

  @Get()
  @ApiOperation({
    summary: 'List where the user is signed in, most recently used first',
  })
  @ApiOkResponse({ type: SessionList })
  @ApiBadRequestResponse({ type: ApiError })
  async list(
    @CurrentSession() current: RequestSession,
    @Query() paging: Paging,
  ): Promise<SessionList> {
    const { items, total } = await this.sessions.list(current.userId, paging);
    return {
      total,
      items: items.map((session) => ({
        ...session,
        isCurrent: session.id === current.id,
      })),
    };
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: "Sign out one of the user's sessions" })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  async end(
    @CurrentSession() { userId }: RequestSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    if (!(await this.sessions.end({ id, userId }, 'removed'))) {
      throw new NotFoundException('Session not found');
    }
  }
}
