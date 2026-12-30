import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { CurrentSession } from '../auth/auth.guard.js';
import { EventsService } from '../events/events.service.js';
import { CreateNote } from '../notes/note.dto.js';
import { NotesService } from '../notes/notes.service.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ItemView } from '../validation/list.js';
import { answer } from './answer.js';
import {
  claudeNoteOpenedEvent,
  claudeNotesListedEvent,
} from './claude-events.js';
import { MARKDOWN_FORMATS } from './markdown-input.js';
import {
  listedNoteSchema,
  openedNoteSchema,
  toListedNote,
  toOpenedNote,
} from './mcp-note.js';
import { NamesService } from './names.service.js';
import { pageInput } from './page-input.js';
import { validateInput } from '../errors/validate-input.js';

/** The tools that let Claude read and create notes. */
@Injectable()
export class NoteTools {
  constructor(
    private readonly notes: NotesService,
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly names: NamesService,
  ) {}

  /** Adds the allowed tools to a server that only answers this user. */
  register(
    server: McpServer,
    session: CurrentSession,
    permissions: Permission[],
  ) {
    if (permissions.includes(Permission.readNotes)) {
      this.registerReading(server, session);
    }
    if (permissions.includes(Permission.createNotes)) {
      this.registerCreating(server, session);
    }
  }

  private registerReading(server: McpServer, { userId }: CurrentSession) {
    server.registerTool(
      'list_notes',
      {
        title: 'List notes',
        description:
          "Lists the user's notes, most recently updated first, with only the start of each. Use get_note to read one in full. Returns one page at a time, with the total number that match.",
        inputSchema: z.strictObject({
          view: z
            .enum(ItemView)
            .default('active')
            .describe('active: not archived. archived: put away.'),
          projectId: z
            .guid()
            .optional()
            .describe('Only notes in this project. The ID from list_projects'),
          areaId: z
            .guid()
            .optional()
            .describe(
              'Only notes in this area, including those in its projects. The ID from list_areas',
            ),
          ...pageInput,
        }),
        outputSchema: z.strictObject({
          notes: z.array(listedNoteSchema),
          total: z.int().describe('How many notes match, on every page'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ view, projectId, areaId, limit, offset }) =>
        answer(async () => {
          const { items, total } = await this.notes.list(userId, {
            view,
            projectId,
            areaId,
            limit,
            offset,
          });
          const names = await this.names.find(userId, items);
          await this.events.record(
            this.prisma,
            userId,
            claudeNotesListedEvent({
              view,
              projectId: projectId ?? null,
              areaId: areaId ?? null,
              limit,
              offset,
              returnedCount: items.length,
              totalCount: total,
            }),
          );
          return {
            notes: items.map((note) => toListedNote(note, names)),
            total,
          };
        }),
    );

    server.registerTool(
      'get_note',
      {
        title: 'Get a note',
        description:
          "Gets one of the user's notes in full, which can be up to 100,000 characters.",
        inputSchema: z.strictObject({
          id: z.guid().describe('The ID from list_notes'),
        }),
        outputSchema: openedNoteSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
        // Claude Code would otherwise save a long note to a file. The longest
        // could be twice its length as JSON.
        _meta: { 'anthropic/maxResultSizeChars': 250_000 },
      },
      ({ id }) =>
        answer(async () => {
          const note = await this.notes.get(userId, id);
          const names = await this.names.find(userId, [note]);
          const event = claudeNoteOpenedEvent(id);
          await this.events.record(this.prisma, userId, event);
          return toOpenedNote(note, names);
        }),
    );
  }

  private registerCreating(server: McpServer, { userId }: CurrentSession) {
    server.registerTool(
      'create_note',
      {
        title: 'Create a note',
        description:
          'Creates a note for the user, and returns it with only the start of its description.',
        // Only the shape. `CreateNote` has the limits, as for other clients.
        inputSchema: z.strictObject({
          title: z.string().describe('Up to 500 characters of plain text'),
          description: z
            .string()
            .optional()
            .describe(
              `The note itself, up to 100,000 characters. ${MARKDOWN_FORMATS}`,
            ),
          projectId: z
            .string()
            .optional()
            .describe(
              'The project to put it in. The ID from list_projects. Only if the user names one',
            ),
          areaId: z
            .string()
            .optional()
            .describe(
              "The area to put it in. The ID from list_areas. Only if the user names one, and never with a project, because the note takes the project's area",
            ),
        }),
        // The start is enough, because Claude has just written the rest.
        outputSchema: listedNoteSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      (input) =>
        answer(async () => {
          const note = await this.notes.create(
            userId,
            await validateInput(CreateNote, input),
          );
          return toListedNote(note, await this.names.find(userId, [note]));
        }),
    );
  }
}
