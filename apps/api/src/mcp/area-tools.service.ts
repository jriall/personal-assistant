import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { AreasService } from '../areas/areas.service.js';
import type { CurrentSession } from '../auth/auth.guard.js';
import { EventsService } from '../events/events.service.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ItemView } from '../validation/list.js';
import { answer } from './answer.js';
import {
  claudeAreaOpenedEvent,
  claudeAreasListedEvent,
} from './claude-events.js';
import { areaSchema, toClaudeArea } from './mcp-area.js';
import { pageInput } from './page-input.js';

/** The tools that let Claude read areas. */
@Injectable()
export class AreaTools {
  constructor(
    private readonly areas: AreasService,
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /** Adds the allowed tools to a server that only answers this user. */
  register(
    server: McpServer,
    { userId }: CurrentSession,
    permissions: Permission[],
  ) {
    if (!permissions.includes(Permission.readAreas)) return;

    server.registerTool(
      'list_areas',
      {
        title: 'List areas',
        description:
          "Lists the user's areas in full, newest first. Areas are the parts of their life that other items belong to. To see what is in one, use its ID with list_projects, list_tasks, list_notes or list_books. Returns one page at a time, with the total number that match.",
        inputSchema: z.strictObject({
          view: z
            .enum(ItemView)
            .default('active')
            .describe('active: not archived. archived: put away.'),
          ...pageInput,
        }),
        outputSchema: z.strictObject({
          areas: z.array(areaSchema),
          total: z.int().describe('How many areas match, on every page'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ view, limit, offset }) =>
        answer(async () => {
          const { items, total } = await this.areas.list(userId, {
            view,
            limit,
            offset,
          });
          await this.events.record(
            this.prisma,
            userId,
            claudeAreasListedEvent({
              view,
              limit,
              offset,
              returnedCount: items.length,
              totalCount: total,
            }),
          );
          return { areas: items.map(toClaudeArea), total };
        }),
    );

    server.registerTool(
      'get_area',
      {
        title: 'Get an area',
        description: "Gets one of the user's areas in full.",
        inputSchema: z.strictObject({
          id: z.guid().describe('The ID from list_areas'),
        }),
        outputSchema: areaSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ id }) =>
        answer(async () => {
          const area = await this.areas.get(userId, id);
          const event = claudeAreaOpenedEvent(id);
          await this.events.record(this.prisma, userId, event);
          return toClaudeArea(area);
        }),
    );
  }
}
