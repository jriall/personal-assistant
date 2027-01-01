import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Book } from '../books/book.dto.js';
import { BooksService } from '../books/books.service.js';
import { CoversService } from '../covers/covers.service.js';
import { imageSize } from '../images/clean-image.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CHOICES_MAX,
  MATCHES_MAX,
  type BookMatches,
  type ChooseCover,
  type CoverChoices,
} from './book-cover.dto.js';
import {
  firstAuthor,
  isCoverShape,
  isSameAuthor,
  isSameTitle,
  shortTitle,
} from './book-match.js';
import {
  OpenLibrary,
  OpenLibraryException,
  type OpenLibraryQuery,
  type OpenLibraryResult,
} from './open-library.js';

/** How many results each search for a book's cover looks at. */
const RESULTS_MAX = 10;
/** How many pictures to try before giving up. */
const PICTURES_MAX = 3;
const COVER_BYTES_MAX = 2 * 1024 * 1024;
const PREVIEW_BYTES_MAX = 500 * 1024;
/** For one book, in milliseconds. Requests are stopped after 30 seconds. */
const SEARCH_TIMEOUT = 12_000;
const HOUR = 60 * 60_000;
const RETRY_HOURS_MAX = 24;
/** The same as in `book.dto.ts`, as a match can become a book. */
const TITLE_MAX = 500;
const AUTHOR_MAX = 200;

type Searched = Pick<Book, 'title' | 'author'>;

/**
 * Finds the covers of books on Open Library. Every method is limited to one
 * user's books.
 */
@Injectable()
export class BookCoversService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly books: BooksService,
    private readonly covers: CoversService,
    private readonly openLibrary: OpenLibrary,
  ) {}

  /** Books with a title like this one, for the user to choose from. */
  async findMatches(title: string): Promise<BookMatches> {
    const results = await this.openLibrary.search({ title }, MATCHES_MAX);
    return {
      items: results
        .filter((result) => result.title.length <= TITLE_MAX)
        .map(({ key, title, authors, year, pageCount, coverId }) => ({
          key,
          title,
          author: listAuthors(authors),
          year,
          pageCount,
          openLibraryCoverId: coverId,
        })),
    };
  }

  /** The covers of every edition of a book that looks the same. */
  async findChoices(userId: string, bookId: string): Promise<CoverChoices> {
    const { title, author } = await this.books.get(userId, bookId);
    const search = await this.prisma.bookCoverSearch.findUnique({
      where: { bookId, userId },
    });
    const current = search?.openLibraryCoverId ?? null;
    const [best] = author ? await this.findSameBook(title, author) : [];
    const editions = best
      ? await this.openLibrary.findEditionCovers(best.key)
      : [];
    const items = [current, best?.coverId, ...editions].filter((id) => !!id);
    return {
      current,
      items: [...new Set(items)].slice(0, CHOICES_MAX) as number[],
    };
  }

  /** One picture to choose from. Only ever passed on, and never saved. */
  async preview(coverId: number): Promise<Buffer> {
    const picture = await this.openLibrary.download(
      coverId,
      'M',
      PREVIEW_BYTES_MAX,
    );
    if (!picture || !isJpeg(picture)) {
      throw new NotFoundException('Preview not found');
    }
    return picture;
  }

  /** Uses a cover that the user chose, whatever its shape. */
  async choose(
    userId: string,
    bookId: string,
    { coverId, openLibraryCoverId }: ChooseCover,
  ): Promise<Book> {
    await this.books.get(userId, bookId); // fails if it is not there
    const picture = await this.openLibrary.download(
      openLibraryCoverId,
      'L',
      COVER_BYTES_MAX,
    );
    if (!picture) {
      throw new BadRequestException('This cover cannot be used. Try another');
    }
    await this.addCover(userId, bookId, picture, openLibraryCoverId, coverId);
    return this.books.get(userId, bookId);
  }

  /**
   * Looks for a cover now, and returns the book. Changes nothing if it has one
   * or the user removed it. Says nothing if that fails, because the hourly job
   * tries again.
   */
  async findNow(userId: string, bookId: string): Promise<Book> {
    const book = await this.books.get(userId, bookId);
    if (book.cover) return book;
    try {
      await this.find(userId, book);
    } catch (error) {
      if (!mustStop(error)) throw error;
    }
    return this.books.get(userId, bookId);
  }

  /**
   * Looks for the cover of a book without one, and remembers what came of it.
   * Only throws if nothing more should be tried for now, or for a mistake of our
   * own.
   */
  private async find(
    userId: string,
    { id: bookId, title, author }: Pick<Book, 'id' | 'title' | 'author'>,
  ): Promise<void> {
    const search = await this.prisma.bookCoverSearch.findUnique({
      where: { bookId, userId },
    });
    if (search?.status === 'manual') return;
    const searched = { title, author };
    try {
      const isFound =
        author !== null &&
        (await this.addBest(userId, bookId, { title, author }));
      if (!isFound) await this.remember(userId, bookId, searched, 'not_found');
    } catch (error) {
      if (mustStop(error)) throw error;
      if (isChanged(error)) return;
      if (!(error instanceof OpenLibraryException)) throw error;
      await this.remember(userId, bookId, searched, 'failed');
    }
  }

  /** Adds the best cover that there is, and returns whether there was one. */
  private async addBest(
    userId: string,
    bookId: string,
    searched: { title: string; author: string },
  ): Promise<boolean> {
    const signal = AbortSignal.timeout(SEARCH_TIMEOUT);
    const { title, author } = searched;
    const results = await this.findSameBook(title, author, signal);
    for (const { coverId } of results.slice(0, PICTURES_MAX)) {
      const picture = await this.openLibrary.download(
        coverId,
        'L',
        COVER_BYTES_MAX,
        signal,
      );
      const size = picture && (await imageSize(picture));
      if (!picture || !size || !isCoverShape(size)) continue;
      try {
        await this.addCover(
          userId,
          bookId,
          picture,
          coverId,
          randomUUID(),
          searched,
        );
        return true;
      } catch (error) {
        // It looked like a picture, but was damaged.
        if (!(error instanceof BadRequestException)) throw error;
      }
    }
    return false;
  }

  /** The same book on Open Library, with the most editions first. */
  private async findSameBook(
    title: string,
    author: string,
    signal?: AbortSignal,
  ): Promise<(OpenLibraryResult & { coverId: number })[]> {
    const short = shortTitle(title);
    const first = firstAuthor(author);
    const queries: OpenLibraryQuery[] = [
      { title, author: first },
      ...(short === title ? [] : [{ title: short, author: first }]),
      { q: `${short} ${first}` },
    ];
    for (const query of queries) {
      const results = await this.openLibrary.search(query, RESULTS_MAX, signal);
      const same = results
        .filter(hasCover)
        .filter(
          (result) =>
            isSameTitle(result.title, title) &&
            isSameAuthor(author, result.authors),
        );
      if (same.length > 0) {
        return same.toSorted((a, b) => b.editionCount - a.editionCount);
      }
    }
    return [];
  }

  private addCover(
    userId: string,
    bookId: string,
    picture: Buffer,
    openLibraryId: number,
    coverId: string,
    /** Only for one that the user did not choose. */
    foundFor?: Searched,
  ) {
    return this.covers.add(
      userId,
      coverId,
      {
        itemType: 'book',
        itemId: bookId,
        openLibrary: { id: openLibraryId, foundFor },
      },
      // Already downloaded, so that a slow one does not block other uploads.
      () => Promise.resolve({ content: picture, fields: {} }),
    );
  }

  /** Does nothing if the book has changed while looking. */
  private remember(
    userId: string,
    bookId: string,
    searched: Searched,
    status: 'not_found' | 'failed',
  ): Promise<void> {
    return this.prisma.$transaction(async (db) => {
      await lockItem(db, userId, 'book', bookId);
      const where = { bookId, userId };
      const book = await this.books.get(userId, bookId, db);
      const search = await db.bookCoverSearch.findUnique({ where });
      if (
        book.cover ||
        search?.status === 'manual' ||
        book.title !== searched.title ||
        book.author !== searched.author
      ) {
        return;
      }
      const attempts = status === 'failed' ? (search?.attempts ?? 0) + 1 : 0;
      const data = {
        status,
        attempts,
        nextAttemptAt: status === 'failed' ? nextAttempt(attempts) : null,
        openLibraryCoverId: null,
      };
      await db.bookCoverSearch.upsert({
        where,
        create: { ...where, ...data },
        update: data,
      });
    });
  }
}

/** After 1 hour, then 2, 4 and so on. */
const nextAttempt = (attempts: number) =>
  new Date(Date.now() + Math.min(2 ** (attempts - 1), RETRY_HOURS_MAX) * HOUR);

const hasCover = (
  result: OpenLibraryResult,
): result is OpenLibraryResult & { coverId: number } => result.coverId !== null;

/** As the user would write them, such as "Ann Lee, Bo Ek and Cy Orr". */
function listAuthors(authors: string[]): string | null {
  const last = authors.at(-1);
  if (!last) return null;
  const all =
    authors.length > 1
      ? `${authors.slice(0, -1).join(', ')} and ${last}`
      : last;
  return all.length <= AUTHOR_MAX
    ? all
    : (authors[0] ?? '').slice(0, AUTHOR_MAX);
}

/**
 * Whether to leave the rest for later: another file is being added, or Open
 * Library asked us to stop.
 */
const mustStop = (error: unknown) =>
  error instanceof OpenLibraryException
    ? error.isRefusal
    : error instanceof HttpException &&
      error.getStatus() === Number(HttpStatus.TOO_MANY_REQUESTS);

/** Whether the user changed the book, or its cover, while it was looked for. */
const isChanged = (error: unknown) =>
  error instanceof HttpException &&
  (error.getStatus() === Number(HttpStatus.CONFLICT) ||
    error.getStatus() === Number(HttpStatus.NOT_FOUND));

const isJpeg = (file: Buffer) =>
  file.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
