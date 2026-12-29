import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { CurrentSession } from '../auth/auth.guard.js';
import { EventsService } from '../events/events.service.js';
import { ProjectStatus } from '../generated/prisma/enums.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { ItemView } from '../validation/list.js';
import { answer } from './answer.js';
import {
  claudeProjectOpenedEvent,
  claudeProjectsListedEvent,
} from './claude-events.js';
import { projectSchema, toClaudeProject } from './mcp-project.js';
import { NamesService } from './names.service.js';
import { pageInput } from './page-input.js';

/** The tools that let Claude read projects. */
@Injectable()
export class ProjectTools {
  constructor(
    private readonly projects: ProjectsService,
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly names: NamesService,
  ) {}

  /** Adds the allowed tools to a server that only answers this user. */
  register(
    server: McpServer,
    { userId, user }: CurrentSession,
    permissions: Permission[],
  ) {
    if (!permissions.includes(Permission.readProjects)) return;

    server.registerTool(
      'list_projects',
      {
        title: 'List projects',
        description:
          "Lists the user's projects in full, newest first. To see what is in one, use its ID with list_tasks or list_notes. Returns one page at a time, with the total number that match.",
        inputSchema: z.strictObject({
          view: z
            .enum(ItemView)
            .default('active')
            .describe(
              'active: every project that is not archived, including finished ones. archived: put away.',
            ),
          status: z.enum(ProjectStatus).optional(),
          areaId: z
            .guid()
            .optional()
            .describe('Only projects in this area. The ID from list_areas'),
          ...pageInput,
        }),
        outputSchema: z.strictObject({
          projects: z.array(projectSchema),
          total: z.int().describe('How many projects match, on every page'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ view, status, areaId, limit, offset }) =>
        answer(async () => {
          const { items, total } = await this.projects.list(
            userId,
            user.timeZone,
            { view, status, areaId, limit, offset },
          );
          const names = await this.names.find(userId, items);
          await this.events.record(
            this.prisma,
            userId,
            claudeProjectsListedEvent({
              view,
              status: status ?? null,
              areaId: areaId ?? null,
              limit,
              offset,
              returnedCount: items.length,
              totalCount: total,
            }),
          );
          return {
            projects: items.map((project) => toClaudeProject(project, names)),
            total,
          };
        }),
    );

    server.registerTool(
      'get_project',
      {
        title: 'Get a project',
        description: "Gets one of the user's projects in full.",
        inputSchema: z.strictObject({
          id: z.guid().describe('The ID from list_projects'),
        }),
        outputSchema: projectSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ id }) =>
        answer(async () => {
          const project = await this.projects.get(userId, id);
          const names = await this.names.find(userId, [project]);
          const event = claudeProjectOpenedEvent(id);
          await this.events.record(this.prisma, userId, event);
          return toClaudeProject(project, names);
        }),
    );
  }
}
