import { Injectable } from '@nestjs/common';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import type { Search, SearchResult, SearchResults } from './search.dto.js';
import { excerpt } from './excerpt.js';
import { searchPerformedEvent } from './search-events.js';

/**
 * How alike two words must be, from 0 to 1. Lower values find worse spelling
 * mistakes, but also more words that have nothing to do with the search.
 */
const MIN_SIMILARITY = 0.45;

/** Makes text comparable, whatever its capitals and accents. */
const foldSql = (text: Prisma.Sql) => Prisma.sql`lower(unaccent(${text}))`;

const wordSql = (word: string) => foldSql(Prisma.sql`${word}::text`);

const outcomeSql = (status: Prisma.Sql) => Prisma.sql`
  CASE WHEN ${status} IN ('done', 'not_doing') THEN ${status}::text END`;

/**
 * Everything the user has, with the text to search. Recurring tasks are left
 * out, because their occurrences have the same text. `heading` is the title and
 * author, and `names` are those of its attachments, if wanted. Nothing is stored
 * for searching, so there is nothing to keep up to date. A search took about a second with 25,000 items and 20 MB of text, so
 * consider an index before there is that much.
 */
const itemsSql = (userId: string, withAttachments: boolean) => {
  const columns = (
    title: Prisma.Sql,
    author: Prisma.Sql,
    description: Prisma.Sql,
  ) => Prisma.sql`
    ${title} AS title, ${author} AS author, ${description} AS description,
    ${foldSql(Prisma.sql`concat_ws(' ', ${title}, ${author})`)} AS heading,
    ${foldSql(Prisma.sql`coalesce(${description}, '')`)} AS body`;
  const none = Prisma.sql`NULL::text`;
  const oneArea = Prisma.sql`array_remove(ARRAY[a.name], NULL)`;
  const owner = Prisma.sql`${userId}::uuid`;
  const noNames = Prisma.sql`ARRAY[]::text[] AS names`;
  /** Takes the column of `attachments` that refers to the item, and its ID. */
  const names = (column: Prisma.Sql, itemId: Prisma.Sql) =>
    withAttachments
      ? Prisma.sql`
        ARRAY(
          SELECT att.name FROM attachments att
          WHERE ${column} = ${itemId} AND att.user_id = ${owner}
            AND att.deleted_at IS NULL
          ORDER BY att.created_at, att.id
        ) AS names`
      : noNames;
  return Prisma.sql`
    SELECT
      'task' AS type, t.id,
      ${columns(Prisma.sql`t.title`, none, Prisma.sql`t.description`)},
      ${names(Prisma.sql`att.task_id`, Prisma.sql`t.id`)},
      p.name AS project, ${oneArea} AS areas,
      ${outcomeSql(Prisma.sql`t.status`)} AS outcome,
      NULL::jsonb AS birthday, t.archived_at, t.updated_at
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    LEFT JOIN areas a ON a.id =
      CASE WHEN t.project_id IS NULL THEN t.area_id ELSE p.area_id END
    WHERE t.user_id = ${owner} AND t.withdrawn_at IS NULL
    UNION ALL
    SELECT
      'note', n.id,
      ${columns(Prisma.sql`n.title`, none, Prisma.sql`n.description`)},
      ${names(Prisma.sql`att.note_id`, Prisma.sql`n.id`)},
      p.name, ${oneArea}, NULL, NULL, n.archived_at, n.updated_at
    FROM notes n
    LEFT JOIN projects p ON p.id = n.project_id
    LEFT JOIN areas a ON a.id =
      CASE WHEN n.project_id IS NULL THEN n.area_id ELSE p.area_id END
    WHERE n.user_id = ${owner}
    UNION ALL
    SELECT
      'project', p.id,
      ${columns(Prisma.sql`p.name`, none, Prisma.sql`p.description`)},
      ${names(Prisma.sql`att.project_id`, Prisma.sql`p.id`)},
      NULL, ${oneArea}, ${outcomeSql(Prisma.sql`p.status`)},
      NULL, p.archived_at, p.updated_at
    FROM projects p
    LEFT JOIN areas a ON a.id = p.area_id
    WHERE p.user_id = ${owner}
    UNION ALL
    SELECT
      'area', a.id,
      ${columns(Prisma.sql`a.name`, none, Prisma.sql`a.description`)},
      ${names(Prisma.sql`att.area_id`, Prisma.sql`a.id`)},
      NULL, ARRAY[]::text[], NULL, NULL, a.archived_at, a.updated_at
    FROM areas a
    WHERE a.user_id = ${owner}
    UNION ALL
    SELECT
      'book', b.id,
      ${columns(Prisma.sql`b.title`, Prisma.sql`b.author`, Prisma.sql`b.description`)},
      ${names(Prisma.sql`att.book_id`, Prisma.sql`b.id`)},
      NULL,
      ARRAY(
        SELECT a.name FROM book_areas ba JOIN areas a ON a.id = ba.area_id
        WHERE ba.book_id = b.id ORDER BY lower(a.name), a.id
      ),
      NULL, NULL, b.archived_at, b.updated_at
    FROM books b
    WHERE b.user_id = ${owner}
    UNION ALL
    SELECT
      'birthday', b.id,
      ${columns(Prisma.sql`b.name`, none, none)},
      ${noNames},
      NULL, ARRAY[]::text[], NULL,
      jsonb_build_object('day', b.day, 'month', b.month, 'year', b.year),
      b.archived_at, b.updated_at
    FROM birthdays b
    WHERE b.user_id = ${owner}`;
};

type Match = Omit<SearchResult, 'excerpt'> & {
  /** Null if there is no need to show any of it. */
  description: string | null;
};

/** Which items match, and the order of the best matches. */
type Matching = { where: Prisma.Sql; best: Prisma.Sql };

const inHeading = (word: string) =>
  Prisma.sql`strpos(heading, ${wordSql(word)}) > 0`;
const inBody = (word: string) => Prisma.sql`strpos(body, ${wordSql(word)}) > 0`;
const inName = (word: string) =>
  Prisma.sql`strpos(${foldSql(Prisma.sql`name`)}, ${wordSql(word)}) > 0`;
/** The names of attachments that have any of the words. */
const namesWithAny = (words: string[]) => Prisma.sql`
  ARRAY(
    SELECT name FROM unnest(names) WITH ORDINALITY AS each_name (name, position)
    WHERE ${Prisma.join(words.map(inName), ' OR ')} ORDER BY position
  )`;
const inNames = (word: string) =>
  Prisma.sql`EXISTS (SELECT FROM unnest(names) AS name WHERE ${inName(word)})`;
const similarity = (word: string) =>
  Prisma.sql`word_similarity(${wordSql(word)}, heading)`;

const allInHeading = (words: string[]) =>
  Prisma.sql`(${Prisma.join(words.map(inHeading), ' AND ')})`;

/** Has every word, each of which can be part of a longer one. */
const exactly = (words: string[]): Matching => ({
  where: Prisma.join(
    words.map(
      (word) =>
        Prisma.sql`(${inHeading(word)} OR ${inBody(word)} OR ${inNames(word)})`,
    ),
    ' AND ',
  ),
  best: Prisma.sql`${allInHeading(words)} DESC`,
});

/**
 * Also accepts words that are only similar to one in the title or author.
 * Comparing descriptions like this is slow, and finds too much, and so would
 * comparing the names of attachments.
 */
const roughly = (words: string[]): Matching => ({
  where: Prisma.join(
    words.map(
      (word) =>
        Prisma.sql`(${similarity(word)} >= ${MIN_SIMILARITY}::real OR ${inHeading(word)} OR ${inBody(word)} OR ${inNames(word)})`,
    ),
    ' AND ',
  ),
  best: Prisma.sql`${Prisma.join(words.map(similarity), ' + ')} DESC`,
});

/** Only finds what belongs to the user. */
@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  async search(
    userId: string,
    { text, isRefresh, ...paging }: Search,
    /** Whether to find items by the names of their attachments, and return them. */
    { withAttachments }: { withAttachments: boolean },
  ): Promise<SearchResults> {
    const words = [...new Set(text.normalize('NFC').split(/\s+/))];
    const find = async ({ where, best }: Matching) => {
      // OFFSET 0 changes nothing except that PostgreSQL then prepares the text
      // of each item once, instead of again for every word.
      const matches = Prisma.sql`
        FROM (${itemsSql(userId, withAttachments)} OFFSET 0) items WHERE ${where}`;
      const items = this.prisma.$queryRaw<Match[]>`
        SELECT
          type, id, title, author, project, areas, outcome, birthday,
          archived_at AS "archivedAt",
          CASE WHEN ${allInHeading(words)} THEN ARRAY[]::text[]
            ELSE ${namesWithAny(words)} END AS "attachmentNames",
          -- Its start would explain nothing if only an attachment has the words.
          CASE WHEN NOT ${allInHeading(words)} AND (
            (${Prisma.join(words.map(inBody), ' OR ')})
            OR NOT (${Prisma.join(words.map(inNames), ' OR ')})
          ) THEN description END AS description
        ${matches}
        ORDER BY ${best}, archived_at IS NOT NULL, updated_at DESC, id DESC
        ${pageSql(paging)}`;
      return findPage(paging, items, async () =>
        toTotal(
          await this.prisma.$queryRaw`SELECT count(*)::int AS total ${matches}`,
        ),
      );
    };

    const exact = await find(exactly(words));
    const isFuzzy = exact.total === 0;
    const { items, total } = isFuzzy ? await find(roughly(words)) : exact;
    const results = {
      items: items.map(({ description, ...item }) => ({
        ...item,
        excerpt: description && excerpt(description, words),
      })),
      total,
      isFuzzy: isFuzzy && total > 0,
    };
    // Loading more results, or the same ones again, is not another search.
    if (!paging.offset && !isRefresh) {
      const event = searchPerformedEvent(text, words, results);
      await this.events.record(this.prisma, userId, event);
    }
    return results;
  }
}
