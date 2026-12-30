import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { CurrentSession } from '../auth/auth.guard.js';
import { EventsService } from '../events/events.service.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Search } from '../search/search.dto.js';
import { SearchService } from '../search/search.service.js';
import { answer } from './answer.js';
import { claudeSearchResultsListedEvent } from './claude-events.js';
import {
  searchResultSchema,
  toClaudeSearchResult,
} from './mcp-search-result.js';
import { LIMIT_MAX, pageInput } from './page-input.js';
import { validateInput } from '../errors/validate-input.js';

/** A search can find any kind of item, so Claude must be able to read them all. */
const REQUIRED = [
  Permission.readTasks,
  Permission.readProjects,
  Permission.readAreas,
  Permission.readNotes,
  Permission.readBooks,
  Permission.readBirthdays,
];

/** The tool that lets Claude search. */
@Injectable()
export class SearchTools {
  constructor(
    private readonly searches: SearchService,
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /** Adds the tool, if allowed, to a server that only answers this user. */
  register(
    server: McpServer,
    { userId }: CurrentSession,
    permissions: Permission[],
  ) {
    if (!REQUIRED.every((permission) => permissions.includes(permission))) {
      return;
    }

    server.registerTool(
      'search',
      {
        title: 'Search',
        description:
          "Searches the user's tasks, projects, areas, notes, books and birthdays, including completed and archived ones, with the best matches first. Finds items that have every word in their title, name, author or description. To read one in full, use its ID with get_task, get_project, get_area, get_note or get_book. A birthday has no more to read, except when it is next, which is in list_birthdays. Returns one page at a time, with the total number that match.",
        // Only the shape. `Search` has the limits, as for other clients.
        inputSchema: z.strictObject({
          text: z
            .string()
            .describe(
              'Words to find, in any order, up to 200 characters. Every word must match, so use few. Part of a word also finds longer ones. Capitals and accents make no difference',
            ),
          limit: z.int().min(1).max(LIMIT_MAX).default(20),
          offset: pageInput.offset,
        }),
        outputSchema: z.strictObject({
          results: z.array(searchResultSchema),
          total: z.int().describe('How many items match, on every page'),
          isFuzzy: z
            .boolean()
            .describe(
              'True if nothing has every word, so these only have similar spellings and may not be what the user meant',
            ),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      (input) =>
        answer(async () => {
          const { items, total, isFuzzy } = await this.searches.search(
            userId,
            await validateInput(Search, input),
            // Claude may not know their names, and finding an item by one would
            // reveal it.
            { withAttachments: false },
          );
          await this.events.record(
            this.prisma,
            userId,
            claudeSearchResultsListedEvent({
              limit: input.limit,
              offset: input.offset,
              returnedCount: items.length,
              totalCount: total,
              isFuzzy,
            }),
          );
          return { results: items.map(toClaudeSearchResult), total, isFuzzy };
        }),
    );
  }
}
