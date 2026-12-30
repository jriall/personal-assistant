import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { CurrentSession } from '../auth/auth.guard.js';
import { BookView } from '../books/book-views.js';
import { CreateBook, UpdateBook, type Book } from '../books/book.dto.js';
import { BooksService } from '../books/books.service.js';
import { EventsService } from '../events/events.service.js';
import { BookStatus } from '../generated/prisma/enums.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { answer } from './answer.js';
import {
  claudeBookOpenedEvent,
  claudeBooksListedEvent,
} from './claude-events.js';
import { MARKDOWN_FORMATS } from './markdown-input.js';
import {
  bookSchema,
  bookSummarySchema,
  toClaudeBook,
  toBookSummary,
} from './mcp-book.js';
import { NamesService } from './names.service.js';
import { pageInput } from './page-input.js';
import { validateInput } from '../errors/validate-input.js';

/** The tools that let Claude read and create books, and change their status. */
@Injectable()
export class BookTools {
  constructor(
    private readonly books: BooksService,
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
    if (permissions.includes(Permission.readBooks)) {
      this.registerReading(server, session);
    }
    if (permissions.includes(Permission.createBooks)) {
      this.registerCreating(server, session);
    }
    // It returns the book, so Claude must also be able to read it.
    if (
      permissions.includes(Permission.updateBookStatus) &&
      permissions.includes(Permission.readBooks)
    ) {
      this.registerUpdatingStatus(server, session);
    }
  }

  private registerReading(server: McpServer, { userId }: CurrentSession) {
    server.registerTool(
      'list_books',
      {
        title: 'List books',
        description:
          "Lists the user's books in full. Returns one page at a time, with the total number that match.",
        inputSchema: z.strictObject({
          view: z
            .enum(BookView)
            .default('active')
            .describe(
              'active: every book that is not archived. want_to_read, reading and read: the books with that status. archived: put away. reading has the latest started first, read has the latest finished first, and the others have the latest added first.',
            ),
          areaId: z
            .guid()
            .optional()
            .describe('Only books in this area. The ID from list_areas'),
          ...pageInput,
        }),
        outputSchema: z.strictObject({
          books: z.array(bookSchema),
          total: z.int().describe('How many books match, on every page'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ view, areaId, limit, offset }) =>
        answer(async () => {
          const { items, total } = await this.books.list(userId, {
            view,
            areaId,
            limit,
            offset,
          });
          const names = await this.findNames(userId, items);
          await this.events.record(
            this.prisma,
            userId,
            claudeBooksListedEvent({
              view,
              areaId: areaId ?? null,
              limit,
              offset,
              returnedCount: items.length,
              totalCount: total,
            }),
          );
          return {
            books: items.map((book) => toClaudeBook(book, names)),
            total,
          };
        }),
    );

    server.registerTool(
      'get_book',
      {
        title: 'Get a book',
        description: "Gets one of the user's books in full.",
        inputSchema: z.strictObject({
          id: z.guid().describe('The ID from list_books'),
        }),
        outputSchema: bookSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ id }) =>
        answer(async () => {
          const book = await this.books.get(userId, id);
          const names = await this.findNames(userId, [book]);
          const event = claudeBookOpenedEvent(id);
          await this.events.record(this.prisma, userId, event);
          return toClaudeBook(book, names);
        }),
    );
  }

  private registerCreating(
    server: McpServer,
    { userId, user }: CurrentSession,
  ) {
    server.registerTool(
      'create_book',
      {
        title: 'Create a book',
        description:
          "Adds a book to the user's list, and returns it without its description. If the book may already be in the list, look for it first, so that it is not added twice.",
        // Only the shape. `CreateBook` has the limits, as for other clients.
        inputSchema: z.strictObject({
          title: z.string().describe('Up to 500 characters of plain text'),
          author: z.string().optional().describe('Up to 200 characters'),
          description: z
            .string()
            .optional()
            .describe(
              `The user's notes about it. Only if they give some. ${MARKDOWN_FORMATS}`,
            ),
          status: z
            .enum(BookStatus)
            .default('want_to_read')
            .describe(
              'want_to_read unless the user says that they are reading it or have read it',
            ),
          rating: z
            .int()
            .optional()
            .describe('From 1 to 5. Only if the user gives one'),
          startDate: z
            .string()
            .nullable()
            .optional()
            .describe(
              'YYYY-MM-DD. If left out for a book with the status reading, it becomes today, so use null if the user started it earlier but did not say when',
            ),
          finishDate: z
            .string()
            .nullable()
            .optional()
            .describe(
              'YYYY-MM-DD. Only for a book with the status read. If left out for one, it becomes today, so use null unless the user has just finished it or says when they did',
            ),
          areaIds: z
            .array(z.string())
            .optional()
            .describe(
              'The areas to put it in. IDs from list_areas. Only if the user names them',
            ),
        }),
        outputSchema: bookSummarySchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      (input) =>
        answer(async () => {
          const book = await this.books.create(
            userId,
            user.timeZone,
            await validateInput(CreateBook, input),
          );
          return toBookSummary(book, await this.findNames(userId, [book]));
        }),
    );
  }

  private registerUpdatingStatus(
    server: McpServer,
    { userId, user }: CurrentSession,
  ) {
    server.registerTool(
      'update_book_status',
      {
        title: "Change a book's status",
        description:
          "Changes the status of a book that is already in the user's list, such as when they start or finish it, and returns the book without its description. It can also correct the dates, by giving the status that the book already has. It cannot change anything else.",
        // Only the shape. `UpdateBook` has the limits, as for other clients.
        inputSchema: z.strictObject({
          id: z
            .guid()
            .describe(
              'The ID from list_books or search. If more than one book could be meant, ask the user which',
            ),
          status: z
            .enum(BookStatus)
            .describe(
              'Changing it from read removes the finish date, so if the user is reading the book again, tell them that first',
            ),
          startDate: z
            .string()
            .nullable()
            .optional()
            .describe(
              'YYYY-MM-DD. Leave it out to keep the one that is saved. If there is none when the book becomes reading, it becomes today, so use null if the user started it earlier but did not say when. Null removes one that is saved',
            ),
          finishDate: z
            .string()
            .nullable()
            .optional()
            .describe(
              'YYYY-MM-DD. Only for the status read. If left out when the book becomes read, it becomes today, so use null if the user finished it earlier but did not say when. Null removes one that is saved',
            ),
        }),
        outputSchema: bookSummarySchema,
        annotations: {
          readOnlyHint: false,
          // It can replace or remove dates.
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      ({ id, ...input }) =>
        answer(async () => {
          const book = await this.books.update(
            userId,
            user.timeZone,
            id,
            await validateInput(UpdateBook, input),
          );
          return toBookSummary(book, await this.findNames(userId, [book]));
        }),
    );
  }

  private findNames(userId: string, books: Book[]) {
    const areaIds = books.flatMap((book) => book.areaIds);
    return this.names.find(
      userId,
      areaIds.map((areaId) => ({ areaId })),
    );
  }
}
