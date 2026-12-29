import { z } from 'zod';
import {
  SearchResultOutcome,
  SearchResultType,
  type SearchResult,
} from '../search/search.dto.js';

/**
 * Everything that Claude can see about an item that a search finds. Whatever is
 * here is sent to Anthropic, so the owner must approve each field before it is
 * added.
 */
export const searchResultSchema = z.strictObject({
  type: z.enum(SearchResultType),
  id: z.string(),
  title: z.string().describe('The name, for a project, area or birthday'),
  author: z.string().nullable().describe('Only for a book'),
  project: z.string().nullable().describe('Name of its project'),
  areas: z
    .array(z.string())
    .describe("Names of its areas, which include its project's"),
  outcome: z
    .enum(SearchResultOutcome)
    .nullable()
    .describe('How a task or project ended, or null if it has not'),
  birthday: z
    .strictObject({
      day: z.int(),
      month: z.int(),
      year: z.int().nullable().describe('Null if it is not known'),
    })
    .nullable()
    .describe('Only for a birthday'),
  archivedAt: z.string().nullable(),
  excerpt: z
    .string()
    .nullable()
    .describe(
      'Part of the description, as plain text. Null if the title and author have every word',
    ),
});

/** Copies each field by name, so that a new one is not included by default. */
export const toClaudeSearchResult = (
  result: SearchResult,
): z.infer<typeof searchResultSchema> => ({
  type: result.type,
  id: result.id,
  title: result.title,
  author: result.author,
  project: result.project,
  areas: result.areas,
  outcome: result.outcome,
  birthday: result.birthday && {
    day: result.birthday.day,
    month: result.birthday.month,
    year: result.birthday.year,
  },
  archivedAt: result.archivedAt?.toISOString() ?? null,
  excerpt: result.excerpt,
});
