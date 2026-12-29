import { z } from 'zod';
import type { Book } from '../books/book.dto.js';
import { BookStatus } from '../generated/prisma/enums.js';
import { nameOf, type Names } from './names.service.js';

/**
 * What Claude is told about a book that it has just created or changed. It
 * leaves out the description, because Claude has written it or does not need it.
 */
export const bookSummarySchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  author: z.string().nullable(),
  status: z.enum(BookStatus),
  rating: z.int().nullable().describe('From 1 to 5, where 5 is best'),
  startDate: z.string().nullable().describe('YYYY-MM-DD'),
  finishDate: z.string().nullable().describe('YYYY-MM-DD'),
  areas: z.array(z.string()).describe('Names of its areas'),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/**
 * Everything that Claude can see about a book. Whatever is here is sent to
 * Anthropic, so the owner must approve each field before it is added.
 */
export const bookSchema = bookSummarySchema.extend({
  description: z.string().nullable().describe('Markdown'),
});

// Both copy each field by name, so that a new one is not included by default.

export const toBookSummary = (
  book: Book,
  names: Names,
): z.infer<typeof bookSummarySchema> => ({
  id: book.id,
  title: book.title,
  author: book.author,
  status: book.status,
  rating: book.rating,
  startDate: book.startDate,
  finishDate: book.finishDate,
  areas: book.areaIds.flatMap((id) => nameOf(names, id) ?? []),
  archivedAt: book.archivedAt?.toISOString() ?? null,
  createdAt: book.createdAt.toISOString(),
  updatedAt: book.updatedAt.toISOString(),
});

export const toClaudeBook = (
  book: Book,
  names: Names,
): z.infer<typeof bookSchema> => ({
  ...toBookSummary(book, names),
  description: book.description,
});
