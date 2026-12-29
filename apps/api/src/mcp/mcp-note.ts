import { z } from 'zod';
import type { Note } from '../notes/note.dto.js';
import { nameOf, type Names } from './names.service.js';

const EXCERPT_MAX = 500;

const noteSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  project: z.string().nullable().describe('Name of its project'),
  area: z
    .string()
    .nullable()
    .describe("Name of its area, which is its project's if it has one"),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/**
 * Everything that Claude can see about a note in a list. Whatever is here is
 * sent to Anthropic, so the owner must approve each field before it is added.
 */
export const listedNoteSchema = noteSchema.extend({
  excerpt: z
    .string()
    .nullable()
    .describe(
      `The start of its description, up to ${EXCERPT_MAX} characters of Markdown`,
    ),
  hasMore: z
    .boolean()
    .describe('Whether the description is longer than the excerpt'),
});

/** The same, for a note that is opened on its own. */
export const openedNoteSchema = noteSchema.extend({
  description: z.string().nullable().describe('Markdown'),
});

// These copy each field by name, so that a new one is not included by default.

const toNote = (note: Note, names: Names): z.infer<typeof noteSchema> => ({
  id: note.id,
  title: note.title,
  project: nameOf(names, note.projectId),
  area: nameOf(names, note.areaId),
  archivedAt: note.archivedAt?.toISOString() ?? null,
  createdAt: note.createdAt.toISOString(),
  updatedAt: note.updatedAt.toISOString(),
});

export const toListedNote = (
  note: Note,
  names: Names,
): z.infer<typeof listedNoteSchema> => ({
  ...toNote(note, names),
  // Without half of an emoji, which is two characters long.
  excerpt:
    note.description?.slice(0, EXCERPT_MAX).replace(/[\uD800-\uDBFF]$/, '') ??
    null,
  hasMore: (note.description?.length ?? 0) > EXCERPT_MAX,
});

export const toOpenedNote = (
  note: Note,
  names: Names,
): z.infer<typeof openedNoteSchema> => ({
  ...toNote(note, names),
  description: note.description,
});
