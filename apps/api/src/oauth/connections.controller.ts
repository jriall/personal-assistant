import {
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { ConnectionsService } from './connections.service.js';
import { Permission } from './permissions.js';

class ConnectionRequest {
  @ApiProperty({ description: 'The name of the app that wants to connect' })
  app: string;

  @ApiProperty({ enum: Permission, enumName: 'Permission', isArray: true })
  permissions: Permission[];
}

class NextStep {
  @ApiProperty({ description: 'Where to send the browser' })
  url: string;
}

/** Only for the browser that started connecting, which has a cookie for it. */
@ApiTags('connections')
@ApiUnauthorizedResponse({ type: ApiError })
@ApiNotFoundResponse({ type: ApiError })
@Controller('connections')
export class ConnectionsController {
  constructor(private readonly connections: ConnectionsService) {}

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Get an app that is waiting to be approved' })
  @ApiOkResponse({ type: ConnectionRequest })
  async get(
    @Param('id') id: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ConnectionRequest> {
    const { app, permissions } = await this.connections.get({
      id,
      request,
      response,
    });
    return { app, permissions };
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Let the app connect' })
  @ApiOkResponse({ type: NextStep })
  @ApiForbiddenResponse({ type: ApiError })
  async approve(
    @CurrentSession() { userId }: Session,
    @Param('id') id: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<NextStep> {
    const attempt = { id, request, response };
    return { url: await this.connections.approve(attempt, userId) };
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Do not let the app connect' })
  @ApiOkResponse({ type: NextStep })
  @ApiForbiddenResponse({ type: ApiError })
  async cancel(
    @Param('id') id: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<NextStep> {
    return { url: await this.connections.cancel({ id, request, response }) };
  }
}
