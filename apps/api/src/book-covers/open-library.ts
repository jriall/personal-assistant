import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setTimeout } from 'node:timers/promises';
import { z } from 'zod';
import type { Env } from '../config/env.js';

const OPEN_LIBRARY = 'https://openlibrary.org';
const OPEN_LIBRARY_COVERS = 'https://covers.openlibrary.org';
/** For each request, in milliseconds. */
const TIMEOUT = 5000;
/** Says nothing about whose books these are, which the owner asked for. */
const HEADERS = { 'user-agent': 'book-covers/1.0' };

const FIELDS =
  'key,title,author_name,cover_i,first_publish_year,number_of_pages_median,edition_count';
/** Becomes part of an address, so it must have exactly this form. */
const workKey = z.string().regex(/^\/works\/OL\d+W$/);
/** Searches list an edition that belongs to no work as if it were one. */
const loneEditionKey = z.string().regex(/^\/works\/OL\d+M$/);

const resultSchema = z.object({
  key: z.union([workKey, loneEditionKey]),
  title: z.string(),
  author_name: z.array(z.string()).optional(),
  /** Missing or -1 without a cover. */
  cover_i: z.int().optional(),
  first_publish_year: z.int().optional(),
  number_of_pages_median: z.int().optional(),
  edition_count: z.int().optional(),
});
const resultsSchema = z.object({ docs: z.array(resultSchema) });

const editionsSchema = z.object({
  entries: z.array(
    // -1 stands for a cover that was removed.
    z.object({ covers: z.array(z.int().nullable()).optional() }),
  ),
});

export type OpenLibraryResult = {
  /** Such as `/works/OL1W`. */
  key: string;
  title: string;
  authors: string[];
  coverId: number | null;
  year: number | null;
  pageCount: number | null;
  editionCount: number;
};

/** What to look for. Everything in it is sent to Open Library. */
export type OpenLibraryQuery =
  { title: string; author?: string } | { q: string };

/** Open Library did not give a usable answer. */
export class OpenLibraryException extends ServiceUnavailableException {
  constructor(
    /** It asked us to stop, so nothing else should be sent for now. */
    readonly isRefusal = false,
  ) {
    super('Open Library is not available');
  }
}

/**
 * The only thing that talks to Open Library. Titles and authors are only ever in
 * the addresses of its requests, so no error of theirs may leave here: it could
 * repeat the address.
 */
@Injectable()
export class OpenLibrary {
  /**
   * Milliseconds between the starts of two searches. Open Library allows one a
   * second without contact details. Only the tests change it.
   */
  static pause = 1000;

  private readonly logger = new Logger(OpenLibrary.name);
  private readonly endpoint: string;
  private readonly coversEndpoint: string;
  /** When the next search may start. Only about this process, which is enough. */
  private nextSearchAt = 0;

  constructor(config: ConfigService<Env, true>) {
    this.endpoint =
      config.get('OPEN_LIBRARY_ENDPOINT', { infer: true }) || OPEN_LIBRARY;
    this.coversEndpoint =
      config.get('OPEN_LIBRARY_COVERS_ENDPOINT', { infer: true }) ||
      OPEN_LIBRARY_COVERS;
  }

  async search(
    query: OpenLibraryQuery,
    limit: number,
    signal?: AbortSignal,
  ): Promise<OpenLibraryResult[]> {
    const url = new URL('/search.json', this.endpoint);
    url.search = new URLSearchParams({
      ...query,
      lang: 'en',
      limit: String(limit),
      fields: FIELDS,
    }).toString();
    const { docs } = await this.getJson(url, resultsSchema, signal);
    return docs
      .filter(({ key }) => workKey.safeParse(key).success)
      .map((result) => ({
        key: result.key,
        title: result.title,
        authors: result.author_name ?? [],
        coverId: toCoverId(result.cover_i),
        year: result.first_publish_year ?? null,
        pageCount: result.number_of_pages_median ?? null,
        editionCount: result.edition_count ?? 0,
      }));
  }

  /** The front covers of a book's editions, without repeating any. */
  async findEditionCovers(key: string): Promise<number[]> {
    const url = new URL(
      `${workKey.parse(key)}/editions.json?limit=100`,
      this.endpoint,
    );
    const { entries } = await this.getJson(url, editionsSchema);
    const ids = entries.map(({ covers }) => toCoverId(covers?.[0]));
    return [...new Set(ids.filter((id) => id !== null))];
  }

  /**
   * Downloads a cover, or returns null if there is none or it is too large. The
   * address is made here from a whole number, so that no caller can make the API
   * fetch anything else. Open Library redirects some to archive.org.
   */
  async download(
    coverId: number,
    size: 'M' | 'L',
    bytesMax: number,
    signal?: AbortSignal,
  ): Promise<Buffer | null> {
    const url = new URL(
      `/b/id/${z.int().positive().parse(coverId)}-${size}.jpg?default=false`,
      this.coversEndpoint,
    );
    return this.request(
      url,
      async (response) => {
        if (response.status === 404) {
          await response.body?.cancel();
          return null;
        }
        const chunks: Uint8Array[] = [];
        let bytes = 0;
        for await (const chunk of response.body ?? []) {
          bytes += chunk.length;
          // Leaving the loop also stops the download.
          if (bytes > bytesMax) return null;
          chunks.push(chunk);
        }
        return Buffer.concat(chunks);
      },
      signal,
    );
  }

  private async getJson<Schema extends z.ZodType>(
    url: URL,
    schema: Schema,
    signal?: AbortSignal,
  ): Promise<z.infer<Schema>> {
    await this.waitForTurn();
    const json = await this.request(
      url,
      (response) => response.json() as Promise<unknown>,
      signal,
    );
    const answer = schema.safeParse(json);
    if (!answer.success) {
      throw this.unavailable('answered in a form that is not known');
    }
    return answer.data;
  }

  /** Spaces searches out, also when several requests need one at once. */
  private async waitForTurn() {
    const now = performance.now(); // never jumps, unlike the time of day
    const startAt = Math.max(now, this.nextSearchAt);
    this.nextSearchAt = startAt + OpenLibrary.pause;
    if (startAt > now) await setTimeout(startAt - now);
  }

  private async request<Result>(
    url: URL,
    read: (response: Response) => Promise<Result>,
    signal?: AbortSignal,
  ): Promise<Result> {
    const limits = [AbortSignal.timeout(TIMEOUT), ...(signal ? [signal] : [])];
    const attempt = async () => {
      const response = await fetch(url, {
        headers: HEADERS,
        signal: AbortSignal.any(limits),
      });
      if (!response.ok && response.status !== 404) {
        await response.body?.cancel();
        throw this.unavailable(
          `answered with status ${response.status}`,
          response.status === 403 || response.status === 429,
        );
      }
      return read(response);
    };
    // Its connections are often reset, and trying again then works.
    return attempt()
      .catch((error: unknown) => {
        if (isFinal(error)) throw error;
        return attempt();
      })
      .catch((error: unknown) => {
        if (error instanceof OpenLibraryException) throw error;
        throw this.unavailable(
          isTimeout(error) ? 'took too long' : 'could not be reached or read',
        );
      });
  }

  /** Takes only our own words, which cannot hold a title. */
  private unavailable(problem: string, isRefusal = false) {
    this.logger.warn(`Open Library ${problem}`);
    return new OpenLibraryException(isRefusal);
  }
}

const toCoverId = (id: number | null | undefined) => (id && id > 0 ? id : null);

const isTimeout = (error: unknown) =>
  error instanceof Error && error.name === 'TimeoutError';

/** Whether trying again straight away would be rude or pointless. */
const isFinal = (error: unknown) =>
  error instanceof OpenLibraryException ||
  error instanceof SyntaxError ||
  isTimeout(error);
