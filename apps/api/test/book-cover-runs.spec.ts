import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { clearDatabase } from './clear-database.js';
import { startFakeGoogle } from './fake-google.js';
import { LANTERNS, startFakeOpenLibrary } from './fake-open-library.js';
import { startFakeStorage } from './fake-storage.js';

const ACCOUNT = 'book-covers@my-project.iam.gserviceaccount.com';
const CHECKS_ACCOUNT = 'scheduler@my-project.iam.gserviceaccount.com';
const PATH = '/book-covers/runs';
const AUDIENCE = `http://localhost:3000/api${PATH}`;

const storage = await startFakeStorage();
const library = await startFakeOpenLibrary();
// Read when the app's modules load, so this must come before they do.
vi.stubEnv('BOOK_COVERS_ACCOUNT', ACCOUNT);
vi.stubEnv('NOTIFICATION_CHECKS_ACCOUNT', CHECKS_ACCOUNT);
vi.stubEnv('IMAGES_ENDPOINT', storage.address);
vi.stubEnv('OPEN_LIBRARY_ENDPOINT', library.address);
vi.stubEnv('OPEN_LIBRARY_COVERS_ENDPOINT', library.address);
const { AppModule } = await import('../src/app.module.js');
const { GOOGLE_ISSUER } = await import('../src/auth/google.service.js');
const { OpenLibrary } = await import('../src/book-covers/open-library.js');
const { UploadQueue } = await import('../src/uploads/upload-queue.js');
const { createOpenApiDocument } = await import('../src/openapi.js');

let app: INestApplication<App>;
let google: Awaited<ReturnType<typeof startFakeGoogle>>;
let prisma: PrismaService;
let userId: string;

beforeAll(async () => {
  google = await startFakeGoogle();
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GOOGLE_ISSUER)
    .useValue(google.issuer)
    .compile();
  app = module.createNestApplication({ logger: false });
  await app.init();
  prisma = app.get(PrismaService);
  OpenLibrary.pause = 0;
});
beforeEach(async () => {
  storage.reset();
  library.reset();
  await clearDatabase(prisma);
  ({ id: userId } = await prisma.user.create({
    data: { email: 'owner@example.com' },
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await clearDatabase(prisma);
  await app.close();
  await google.stop();
  await storage.stop();
  await library.stop();
});

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

/** Adds a book that Open Library knows, which has been left alone for a while. */
async function addBook({
  title = LANTERNS.title,
  search,
  ...input
}: {
  title?: string;
  status?: 'want_to_read' | 'reading' | 'read';
  archivedAt?: Date;
  updatedAt?: Date;
  search?: {
    status: 'failed' | 'not_found' | 'manual';
    attempts?: number;
    nextAttemptAt?: Date;
  };
} = {}) {
  const { id } = await prisma.book.create({
    data: {
      userId,
      title,
      author: LANTERNS.author_name?.[0],
      updatedAt: minutesAgo(6),
      ...input,
      coverSearch: search && { create: { userId, ...search } },
    },
  });
  return id;
}

/** Makes Open Library know these titles, each with a cover of its own. */
const know = (titles: string[]) =>
  library.setResults(
    titles.map((title, index) => ({
      ...LANTERNS,
      title,
      cover_i: 300 + index,
    })),
  );

const run = (token?: string) => {
  const sent = request(app.getHttpServer()).post(PATH);
  return token === undefined ? sent : sent.auth(token, { type: 'bearer' });
};
const runNow = async () =>
  run(await google.idToken(AUDIENCE, { email: ACCOUNT })).expect(204, '');

const statusOf = async (bookId: string) =>
  (await prisma.bookCoverSearch.findUnique({ where: { bookId } }))?.status;
const hasCover = async (bookId: string) =>
  (await prisma.cover.count({ where: { bookId, deletedAt: null } })) === 1;

const searchedTitles = () =>
  library.requests
    .map(({ url }) => new URL(url, library.address).searchParams.get('title'))
    .filter((title) => title !== null);

it('finds the cover of a book that is waiting, as the system', async () => {
  const id = await addBook();
  const before = await prisma.book.findUnique({ where: { id } });
  await runNow();
  expect(await hasCover(id)).toBe(true);
  expect(await statusOf(id)).toBe('found');
  // Looking for it is not a change to the book.
  expect(await prisma.book.findUnique({ where: { id } })).toEqual(before);
  expect(await prisma.event.findMany()).toMatchObject([
    { name: 'cover.created', source: 'system', userId },
  ]);
  library.reset();
  await runNow();
  expect(library.requests).toEqual([]);
});

it('tries a failed one again once it is due', async () => {
  const search = { status: 'failed' as const, attempts: 2 };
  const due = await addBook({
    search: { ...search, nextAttemptAt: minutesAgo(1) },
  });
  const later = await addBook({
    search: { ...search, nextAttemptAt: minutesAgo(-1) },
  });
  await runNow();
  expect(await statusOf(due)).toBe('found');
  expect(await statusOf(later)).toBe('failed');
});

it.each([
  ['archived', { archivedAt: new Date() }],
  ['just edited', { updatedAt: minutesAgo(4) }],
  ['not found before', { search: { status: 'not_found' as const } }],
  ['left to the user', { search: { status: 'manual' as const } }],
])('leaves out a book that was %s', async (_case, input) => {
  const id = await addBook(input);
  await runNow();
  expect(library.requests).toEqual([]);
  expect(await hasCover(id)).toBe(false);
});

it('starts with what is on screen first', async () => {
  for (const [title, status] of [
    ['Finished', 'read'],
    ['Older', 'want_to_read'],
    ['Newer', 'want_to_read'],
    ['Current', 'reading'],
  ] as const) {
    await addBook({ title, status });
  }
  await runNow();
  expect([...new Set(searchedTitles())]).toEqual([
    'Current',
    'Newer',
    'Older',
    'Finished',
  ]);
});

it('starts no new book after 15 seconds', async () => {
  const now = Date.now();
  vi.useFakeTimers({ toFake: ['Date'], now });
  know(['First', 'Second', 'Third']);
  const ids = [
    await addBook({ title: 'Third', updatedAt: minutesAgo(9) }),
    await addBook({ title: 'Second', updatedAt: minutesAgo(9) }),
    await addBook({ title: 'First', updatedAt: minutesAgo(9) }),
  ];
  library.before((url) => {
    if (url.pathname === '/search.json') vi.setSystemTime(Date.now() + 8000);
    return false;
  });
  await runNow();
  expect(searchedTitles()).toEqual(['First', 'Second']);
  expect(await Promise.all(ids.map(hasCover))).toEqual([false, true, true]);
});

describe('when something fails', () => {
  it('carries on with the other books', async () => {
    know(['First', 'Second', 'Third']);
    const third = await addBook({ title: 'Third' });
    const second = await addBook({ title: 'Second' });
    const first = await addBook({ title: 'First' });
    library.before((url, response) => {
      if (url.searchParams.get('title') !== 'First') return false;
      response.writeHead(500).end();
      return true;
    });
    // Something of our own, which also must not be tried first every hour.
    const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    vi.spyOn(app.get(UploadQueue), 'run').mockRejectedValueOnce(
      new Error('Mistake'),
    );
    await runNow();
    expect(await statusOf(first)).toBe('failed');
    expect(await statusOf(second)).toBe('failed');
    expect(await statusOf(third)).toBe('found');
    expect(log).toHaveBeenCalledTimes(1);
  });

  it.each([403, 429])(
    'stops when Open Library answers %i, and marks nothing as failed',
    async (status) => {
      const ids = [await addBook(), await addBook()];
      library.before((_url, response) => {
        response.writeHead(status).end();
        return true;
      });
      await runNow();
      expect(library.requests).toHaveLength(1);
      expect(await Promise.all(ids.map(statusOf))).toEqual([
        undefined,
        undefined,
      ]);
    },
  );

  it('stops while the user is adding a file, and marks nothing as failed', async () => {
    const ids = [await addBook(), await addBook()];
    let finish = () => {};
    const upload = app
      .get(UploadQueue)
      .run(() => new Promise<void>((resolve) => (finish = resolve)));
    await runNow();
    finish();
    await upload;
    expect(searchedTitles()).toHaveLength(1);
    expect(await Promise.all(ids.map(statusOf))).toEqual([
      undefined,
      undefined,
    ]);
    await runNow();
    expect(await Promise.all(ids.map(hasCover))).toEqual([true, true]);
  });

  it('never replaces a cover that was added while it was looking', async () => {
    const bookId = await addBook();
    library.before(async (url) => {
      if (!url.pathname.startsWith('/b/id/')) return false;
      await prisma.cover.create({
        data: {
          id: randomUUID(),
          userId,
          bookId,
          fileKey: randomUUID(),
          width: 1,
          height: 1,
          sizeBytes: 1,
        },
      });
      return false;
    });
    await runNow();
    expect(await prisma.cover.findMany()).toMatchObject([
      { width: 1, deletedAt: null },
    ]);
  });
});

it.each<[string, () => Promise<string> | undefined, number]>([
  ['no token', () => undefined, 401],
  [
    'a token for checking notifications',
    () =>
      google.idToken('http://localhost:3000/api/notification-checks', {
        email: ACCOUNT,
      }),
    401,
  ],
  [
    'the account that checks notifications',
    () => google.idToken(AUDIENCE, { email: CHECKS_ACCOUNT }),
    403,
  ],
  ["the owner's own account", () => google.idToken(AUDIENCE), 403],
])('refuses %s', async (_, getToken, status) => {
  await addBook();
  await run(await getToken()).expect(status);
  expect(library.requests).toEqual([]);
});

it('is not in the OpenAPI spec', () => {
  const paths = Object.keys(createOpenApiDocument(app).paths);
  expect(paths).toContain('/book-covers/search');
  expect(paths).not.toContain(PATH);
});
