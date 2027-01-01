import { Injectable, NotFoundException } from '@nestjs/common';
import { AreasService } from '../areas/areas.service.js';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { attachmentsSql } from '../attachments/attachment-rows.js';
import { coverSql } from '../covers/cover-rows.js';
import { imagesSql } from '../images/image-rows.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { fromDatabaseDate, toDatabaseDate } from '../validation/date.js';
import { countValues } from '../validation/filter-counts.js';
import { sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import { today } from '../validation/today.js';
import { changeDates, type ReadingDates } from './book-dates.js';
import {
  bookArchivedEvent,
  bookCreatedEvent,
  bookRestoredEvent,
  bookUpdatedEvent,
} from './book-events.js';
import { sortColumns, viewQuery } from './book-views.js';
import type {
  Book,
  BookCounts,
  BookList,
  CountBooks,
  CreateBook,
  ListBooks,
  UpdateBook,
} from './book.dto.js';

type BookRow = Omit<Book, 'startDate' | 'finishDate'> & {
  startDate: Date | null;
  finishDate: Date | null;
};

const NEW_BOOK: ReadingDates = {
  status: 'want_to_read',
  startDate: null,
  finishDate: null,
};

/** Which books a list shows, as conditions on books as b. */
const matchesSql = (userId: string, { view, areaId }: CountBooks) =>
  Prisma.join(
    [
      Prisma.sql`b.user_id = ${userId}::uuid`,
      ...(view ? [viewQuery(view).where] : []),
      ...(areaId
        ? [
            Prisma.sql`EXISTS (
              SELECT 1 FROM book_areas
              WHERE book_id = b.id AND area_id = ${areaId}::uuid
            )`,
          ]
        : []),
    ],
    ' AND ',
  );

/** Every method is limited to one user's books. */
@Injectable()
export class BooksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly areas: AreasService,
  ) {}

  create(userId: string, timeZone: string, input: CreateBook): Promise<Book> {
    return this.prisma.$transaction(async (db) => {
      const { title, author, description, rating } = input;
      const areaIds = await this.checkAreas(db, userId, [], input.areaIds);
      const { id } = await db.book.create({
        data: {
          userId,
          title,
          author,
          description,
          rating,
          ...toData(changeDates(NEW_BOOK, input, today(timeZone))),
          areas: { create: areaIds?.map((areaId) => ({ areaId })) },
        },
        select: { id: true },
      });
      const book = await this.get(userId, id, db);
      await this.events.record(db, userId, bookCreatedEvent(book));
      return book;
    });
  }

  /** Without a view, returns every book, including archived ones. */
  list(
    userId: string,
    { view, areaId, sort, direction, ...paging }: ListBooks,
  ): Promise<BookList> {
    const orderBy = view && viewQuery(view).orderBy;
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      ...(orderBy ? [orderBy] : []),
      Prisma.sql`b.created_at DESC`,
      Prisma.sql`b.id DESC`,
    ];
    const matches = matchesSql(userId, { view, areaId });
    const books = this.find(
      this.prisma,
      matches,
      Prisma.sql`ORDER BY ${Prisma.join(order)} ${pageSql(paging)}`,
    );
    return findPage(paging, books, async () =>
      toTotal(
        await this.prisma.$queryRaw`
        SELECT count(*)::int AS total FROM books b WHERE ${matches}`,
      ),
    );
  }

  async count(userId: string, { view }: CountBooks): Promise<BookCounts> {
    return {
      area: await countValues(
        this.prisma,
        Prisma.sql`ba.area_id`,
        Prisma.sql`b.id`,
        Prisma.sql`
          FROM books b
          LEFT JOIN book_areas ba ON ba.book_id = b.id
          WHERE ${matchesSql(userId, { view })}`,
      ),
    };
  }

  /** Also returns archived books. */
  async get(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<Book> {
    const [book] = await this.find(
      db,
      Prisma.sql`b.id = ${id}::uuid AND b.user_id = ${userId}::uuid`,
    );
    // Also used for another user's book, so as not to reveal that it exists.
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }

  update(
    userId: string,
    timeZone: string,
    id: string,
    input: UpdateBook,
  ): Promise<Book> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      const { title, author, description, rating } = input;
      const areaIds = await this.checkAreas(
        db,
        userId,
        before.areaIds,
        input.areaIds,
      );
      await db.book.update({
        where: { id, userId },
        data: {
          title,
          author,
          description,
          rating,
          ...toData(changeDates(before, input, today(timeZone))),
          areas: areaIds && {
            deleteMany: { areaId: { notIn: areaIds } },
            create: areaIds
              .filter((areaId) => !before.areaIds.includes(areaId))
              .map((areaId) => ({ areaId })),
          },
        },
      });
      const after = await this.get(userId, id, db);
      if (before.title !== after.title || before.author !== after.author) {
        // So that its cover is looked for again. Keeps one that was found.
        await db.bookCoverSearch.deleteMany({
          where: {
            bookId: id,
            userId,
            status: { in: ['not_found', 'failed'] },
          },
        });
      }
      const event = bookUpdatedEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      return after;
    });
  }

  archive(userId: string, id: string): Promise<Book> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      // Archiving twice, such as on a retry, keeps the original time.
      if (before.archivedAt) return before;
      await db.book.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
      });
      const after = await this.get(userId, id, db);
      await this.events.record(db, userId, bookArchivedEvent(after));
      return after;
    });
  }

  restore(userId: string, id: string): Promise<Book> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      if (!before.archivedAt) return before;
      await db.book.update({
        where: { id, userId },
        data: { archivedAt: null },
      });
      const after = await this.get(userId, id, db);
      await this.events.record(db, userId, bookRestoredEvent(before, after));
      return after;
    });
  }

  /** Makes simultaneous changes to the same book take turns, and returns it. */
  private async lock(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<Book> {
    await lockItem(db, userId, 'book', id);
    return this.get(userId, id, db);
  }

  private async find(
    db: Prisma.TransactionClient,
    /** Must limit the books to those of one user. */
    where: Prisma.Sql,
    orderAndPage = Prisma.empty,
  ): Promise<Book[]> {
    // Prisma cannot sort without regard to case, or put empty values last.
    const books = await db.$queryRaw<BookRow[]>`
      SELECT
        b.id, b.title, b.author, b.description, b.status, b.rating,
        b.start_date AS "startDate", b.finish_date AS "finishDate",
        ARRAY(
          SELECT a.id
          FROM book_areas ba
          JOIN areas a ON a.id = ba.area_id
          WHERE ba.book_id = b.id
          ORDER BY lower(a.name), a.id
        ) AS "areaIds",
        ${imagesSql(Prisma.sql`i.book_id`, Prisma.sql`b.id`)},
        ${coverSql(Prisma.sql`cov.book_id`, Prisma.sql`b.id`)},
        ${attachmentsSql(Prisma.sql`att.book_id`, Prisma.sql`b.id`)},
        b.archived_at AS "archivedAt", b.created_at AS "createdAt",
        b.updated_at AS "updatedAt"
      FROM books b
      WHERE ${where}
      ${orderAndPage}`;
    return books.map((book) => ({
      ...book,
      startDate: book.startDate && fromDatabaseDate(book.startDate),
      finishDate: book.finishDate && fromDatabaseDate(book.finishDate),
    }));
  }

  /** Returns the areas to save, or throws if the book cannot be put in one. */
  private async checkAreas(
    db: Prisma.TransactionClient,
    userId: string,
    currentIds: string[],
    ids?: string[],
  ) {
    if (!ids) return undefined;
    // The same ID can be written in capitals.
    const areaIds = [...new Set(ids.map((id) => id.toLowerCase()))];
    for (const id of areaIds) {
      // A book already in an archived area may stay there.
      if (currentIds.includes(id)) continue;
      await this.areas.checkCanAddTo(userId, id, db, 'areaIds');
    }
    return areaIds;
  }
}

const toData = ({ status, startDate, finishDate }: ReadingDates) => ({
  status,
  startDate: startDate && toDatabaseDate(startDate),
  finishDate: finishDate && toDatabaseDate(finishDate),
});
