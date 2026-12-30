import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { CurrentSession } from '../auth/auth.guard.js';
import { CreateBirthday, UpdateBirthday } from '../birthdays/birthday.dto.js';
import { BirthdaysService } from '../birthdays/birthdays.service.js';
import { EventsService } from '../events/events.service.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ItemView } from '../validation/list.js';
import { answer } from './answer.js';
import { claudeBirthdaysListedEvent } from './claude-events.js';
import { birthdaySchema, toClaudeBirthday } from './mcp-birthday.js';
import { pageInput } from './page-input.js';
import { validateInput } from '../errors/validate-input.js';

/** The tools that let Claude read, create and change birthdays. */
@Injectable()
export class BirthdayTools {
  constructor(
    private readonly birthdays: BirthdaysService,
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /** Adds the allowed tools to a server that only answers this user. */
  register(
    server: McpServer,
    session: CurrentSession,
    permissions: Permission[],
  ) {
    if (permissions.includes(Permission.readBirthdays)) {
      this.registerReading(server, session);
    }
    if (permissions.includes(Permission.createBirthdays)) {
      this.registerCreating(server, session);
    }
    // It returns the birthday, so Claude must also be able to read it.
    if (
      permissions.includes(Permission.updateBirthdays) &&
      permissions.includes(Permission.readBirthdays)
    ) {
      this.registerUpdating(server, session);
    }
  }

  private registerReading(server: McpServer, { userId, user }: CurrentSession) {
    server.registerTool(
      'list_birthdays',
      {
        title: 'List birthdays',
        description:
          "Lists the birthdays of people the user knows, in full, with the soonest first. To find one person's, look through every page. Returns one page at a time, with the total number that match.",
        inputSchema: z.strictObject({
          view: z
            .enum(ItemView)
            .default('active')
            .describe('active: not archived. archived: put away.'),
          ...pageInput,
        }),
        outputSchema: z.strictObject({
          birthdays: z.array(birthdaySchema),
          total: z.int().describe('How many birthdays match, on every page'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ view, limit, offset }) =>
        answer(async () => {
          const { items, total } = await this.birthdays.list(
            userId,
            user.timeZone,
            { view, limit, offset },
          );
          await this.events.record(
            this.prisma,
            userId,
            claudeBirthdaysListedEvent({
              view,
              limit,
              offset,
              returnedCount: items.length,
              totalCount: total,
            }),
          );
          return { birthdays: items.map(toClaudeBirthday), total };
        }),
    );
  }

  private registerCreating(
    server: McpServer,
    { userId, user }: CurrentSession,
  ) {
    server.registerTool(
      'create_birthday',
      {
        title: 'Create a birthday',
        description:
          "Adds someone's birthday to the user's list, and returns it. If it may already be in the list, look for it first, so that it is not added twice.",
        // Only the shape. `CreateBirthday` has the limits, as for other clients.
        inputSchema: z.strictObject({
          name: z
            .string()
            .describe('Whose birthday it is, up to 200 characters'),
          day: z.int(),
          month: z.int().describe('From 1 to 12'),
          year: z
            .int()
            .optional()
            .describe(
              'The year of birth, with four digits. Leave it out unless the user gives it or an age that decides it',
            ),
        }),
        outputSchema: birthdaySchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      (input) =>
        answer(async () =>
          toClaudeBirthday(
            await this.birthdays.create(
              userId,
              user.timeZone,
              await validateInput(CreateBirthday, input),
            ),
          ),
        ),
    );
  }

  private registerUpdating(
    server: McpServer,
    { userId, user }: CurrentSession,
  ) {
    server.registerTool(
      'update_birthday',
      {
        title: 'Change a birthday',
        description:
          "Changes the name or date of a birthday that is already in the user's list, and returns it. Anything left out stays as it is. It cannot archive or restore a birthday.",
        // Only the shape. `UpdateBirthday` has the limits, as for other clients.
        inputSchema: z.strictObject({
          id: z
            .guid()
            .describe(
              'The ID from list_birthdays or search. If more than one birthday could be meant, ask the user which',
            ),
          name: z
            .string()
            .optional()
            .describe('Whose birthday it is, up to 200 characters'),
          day: z.int().optional(),
          month: z.int().optional().describe('From 1 to 12'),
          year: z
            .int()
            .nullable()
            .optional()
            .describe(
              'The year of birth, with four digits. Only if the user gives it or an age that decides it. Null removes one that is saved',
            ),
        }),
        outputSchema: birthdaySchema,
        annotations: {
          readOnlyHint: false,
          // It replaces what was saved.
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      ({ id, ...input }) =>
        answer(async () =>
          toClaudeBirthday(
            await this.birthdays.update(
              userId,
              user.timeZone,
              id,
              await validateInput(UpdateBirthday, input),
            ),
          ),
        ),
    );
  }
}
