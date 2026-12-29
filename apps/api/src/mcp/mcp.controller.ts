import { toNodeHandler } from '@modelcontextprotocol/node';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import {
  All,
  Controller,
  ForbiddenException,
  Logger,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { Public } from '../auth/public.decorator.js';
import type { Env } from '../config/env.js';
import type { Permission } from '../oauth/permissions.js';
import { AreaTools } from './area-tools.service.js';
import { BirthdayTools } from './birthday-tools.service.js';
import { BookTools } from './book-tools.service.js';
import { McpAuthGuard, Permissions } from './mcp-auth.guard.js';
import { NoteTools } from './note-tools.service.js';
import { ProjectTools } from './project-tools.service.js';
import { SearchTools } from './search-tools.service.js';
import { TaskTools } from './task-tools.service.js';

/**
 * Lets Claude use the app, through the Model Context Protocol. Not in the
 * OpenAPI spec, because MCP clients ask the server itself what it can do.
 */
// Not really public: it has its own check, because it takes different tokens.
@Public()
@UseGuards(McpAuthGuard)
@ApiExcludeController()
@Controller('mcp')
export class McpController {
  private readonly logger = new Logger(McpController.name);
  private readonly origin: string;

  constructor(
    private readonly taskTools: TaskTools,
    private readonly projectTools: ProjectTools,
    private readonly areaTools: AreaTools,
    private readonly noteTools: NoteTools,
    private readonly bookTools: BookTools,
    private readonly birthdayTools: BirthdayTools,
    private readonly searchTools: SearchTools,
    config: ConfigService<Env, true>,
  ) {
    this.origin = new URL(config.get('PUBLIC_API_URL', { infer: true })).origin;
  }

  // Every method, because the library answers the ones that it does not support
  // in the way that MCP requires.
  @All()
  async handle(
    @CurrentSession() session: Session,
    @Permissions() permissions: Permission[],
    @Req() request: Request,
    @Res() response: Response,
  ) {
    // MCP requires this check. Only browsers send an origin.
    const { origin } = request.headers;
    if (origin !== undefined && origin !== this.origin) {
      throw new ForbiddenException('Cross-site request rejected');
    }

    // Made for each request, so that nothing is kept between requests and the
    // tools can only reach this user's data.
    const handler = createMcpHandler(
      () => this.createServer(session, permissions),
      {
        // These stay open to announce new tools, which would keep the API running
        // for nothing: the tools only change with a release.
        maxSubscriptions: 0,
        // Only the kind, because the message can repeat what was sent.
        onerror: ({ name }) => this.logger.warn(`Request rejected: ${name}`),
      },
    );
    await toNodeHandler(handler)(request, response, request.body);
  }

  private createServer(session: Session, permissions: Permission[]) {
    const server = new McpServer(
      {
        name: 'personal-assistant',
        title: 'Personal assistant',
        version: '1.0.0',
      },
      {
        capabilities: { tools: { listChanged: false } },
        // Shows which tool was used. `PrivateSpanExporter` removes the rest.
        openTelemetry: true,
      },
    );
    for (const tools of [
      this.taskTools,
      this.projectTools,
      this.areaTools,
      this.noteTools,
      this.bookTools,
      this.birthdayTools,
      this.searchTools,
    ]) {
      tools.register(server, session, permissions);
    }
    return server;
  }
}
