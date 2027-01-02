import * as Sentry from '@sentry/node';
import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { startErrorReports } from '../src/errors/error-reports.js';
import {
  drawCover,
  LANTERNS,
  startFakeOpenLibrary,
  type FakeResult,
} from './fake-open-library.js';
import { startFakeStorage } from './fake-storage.js';

const storage = await startFakeStorage();
const library = await startFakeOpenLibrary();
process.env.IMAGES_ENDPOINT = storage.address;
process.env.OPEN_LIBRARY_ENDPOINT = library.address;
process.env.OPEN_LIBRARY_COVERS_ENDPOINT = library.address;
// Imported afterwards, because the settings are read when it loads.
const { UNKNOWN_ID, useSignedInApp } = await import('./signed-in-app.js');
const { OpenLibrary } = await import('../src/book-covers/open-library.js');
const { Logger } = await import('@nestjs/common');
const { CloudLogger } = await import('../src/logging/cloud-logger.js');

type Cover = { id: string; width: number; height: number };
type Book = {
  id: string;
  title: string;
  author: string | null;
  cover: Cover | null;
};

const TITLE = 'The Lantern Keepers';
const AUTHOR = 'Mara Ellwood';
const NOT_AVAILABLE = {
  statusCode: 503,
  message: 'Open Library is not available',
};

const app = useSignedInApp();
const { send } = app;

beforeEach(() => {
  OpenLibrary.pause = 0;
  storage.reset();
  library.reset();
});
afterEach(() => vi.restoreAllMocks());
afterAll(storage.stop);
afterAll(library.stop);

async function createBook(input: object = {}) {
  const { body } = await send('post', '/books', {
    title: TITLE,
    author: AUTHOR,
    ...input,
  }).expect(201);
  return body as Book;
}

async function getBook(id: string) {
  const { body } = await send('get', `/books/${id}`).expect(200);
  return body as Book;
}

async function findCover(id: string) {
  const { body } = await send('post', `/books/${id}/find-cover`).expect(200);
  return body as Book;
}

const choose = (
  bookId: string,
  openLibraryCoverId = 102,
  coverId = randomUUID() as string,
) =>
  send('put', `/books/${bookId}/open-library-cover`, {
    coverId,
    openLibraryCoverId,
  });

const addPhoto = async (bookId: string) =>
  send('put', `/covers/${randomUUID()}?itemType=book&itemId=${bookId}`)
    .attach('file', await drawCover(1), 'photo.jpg')
    .expect(200);

const searchOf = (bookId: string) =>
  app.prisma.bookCoverSearch.findUnique({ where: { bookId } });

/** Covers that differ from what their events say. */
const coverMismatches = () =>
  app.prisma.$queryRaw`
    SELECT * FROM event_mismatches WHERE item_type = 'cover'`;

const searches = () =>
  library.requests
    .filter(({ url }) => url.startsWith('/search.json'))
    .map(({ url }) => new URL(url, library.address).searchParams);

const downloads = () =>
  library.requests
    .filter(({ url }) => url.startsWith('/b/id/'))
    .map(({ url }) => url);

const result = (changes: Partial<FakeResult>): FakeResult => ({
  ...LANTERNS,
  ...changes,
});

describe('signed out or for somebody else', () => {
  it.each([
    ['post', '/book-covers/search'],
    ['get', '/book-covers/previews/101'],
    ['get', `/books/${UNKNOWN_ID}/cover-choices`],
    ['put', `/books/${UNKNOWN_ID}/open-library-cover`],
    ['post', `/books/${UNKNOWN_ID}/find-cover`],
  ] as const)('refuses to %s %s', async (method, path) => {
    await app.sendSignedOut(method, path).expect(401);
    expect(library.requests).toEqual([]);
  });

  it('never says whether a book of another user exists', async () => {
    for (const id of [app.others.books, UNKNOWN_ID]) {
      await send('get', `/books/${id}/cover-choices`).expect(404);
      await send('post', `/books/${id}/find-cover`).expect(404);
      await choose(id).expect(404);
    }
    expect(library.requests).toEqual([]);
    expect(await app.prisma.cover.count()).toBe(0);
    expect(await app.prisma.bookCoverSearch.count()).toBe(0);
  });
});

it('has no endpoint for the hourly job unless an account may use it', () =>
  send('post', '/book-covers/runs').expect(404));

describe('POST /books/:id/find-cover', () => {
  it('adds the cover that it finds', async () => {
    const { id } = await createBook();
    const book = await findCover(id);
    expect(book).toMatchObject({
      id,
      title: TITLE,
      cover: { width: 330, height: 500, position: 50 },
    });
    expect(await getBook(id)).toEqual(book);
    expect(await searchOf(id)).toMatchObject({
      status: 'found',
      attempts: 0,
      nextAttemptAt: null,
      openLibraryCoverId: 101,
    });
    const events = await app.prisma.event.findMany({
      where: { name: 'cover.created' },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.itemId).toBe(book.cover?.id);
    expect(await coverMismatches()).toEqual([]);
  });

  it('sends nothing but the title and author, and a plain name for itself', async () => {
    const { id } = await createBook({
      description: 'Secret',
      rating: 4,
      status: 'read',
    });
    await findCover(id);
    expect(searches().map((query) => Object.fromEntries(query))).toEqual([
      {
        title: TITLE,
        author: AUTHOR,
        lang: 'en',
        limit: '10',
        fields:
          'key,title,author_name,cover_i,first_publish_year,number_of_pages_median,edition_count',
      },
    ]);
    expect(downloads()).toEqual(['/b/id/101-L.jpg?default=false']);
    for (const { headers } of library.requests) {
      expect(headers['user-agent']).toBe('book-covers/1.0');
      expect(Object.keys(headers)).not.toContain('referer');
      expect(Object.keys(headers)).not.toContain('traceparent');
    }
  });

  it('searches again without the subtitle', async () => {
    const { id } = await createBook({ title: `${TITLE}: A Novel` });
    expect((await findCover(id)).cover).not.toBeNull();
    expect(searches().map((query) => query.get('title'))).toEqual([
      `${TITLE}: A Novel`,
      TITLE,
    ]);
  });

  it('searches everywhere last', async () => {
    library.before((url, response) => {
      if (!url.searchParams.has('title')) return false;
      response.end(JSON.stringify({ docs: [] }));
      return true;
    });
    const { id } = await createBook({
      title: `${TITLE} (Large Print)`,
      author: `${AUTHOR} and Tobias Renn`,
    });
    expect((await findCover(id)).cover).not.toBeNull();
    expect(searches().map((query) => query.get('q'))).toEqual([
      null,
      null,
      `${TITLE} ${AUTHOR}`,
    ]);
  });

  it('prefers the book with the most editions', async () => {
    library.setResults([
      result({ cover_i: 301, edition_count: 2 }),
      result({ cover_i: 302, edition_count: 30 }),
      result({ cover_i: 303, edition_count: undefined }),
    ]);
    const { id } = await createBook();
    await findCover(id);
    expect((await searchOf(id))?.openLibraryCoverId).toBe(302);
  });

  it.each<[string, Partial<FakeResult>]>([
    ['is about it', { title: `Summary of ${TITLE}` }],
    ['is by someone else', { author_name: ['Tobias Renn Mara Ellwoods'] }],
    ['has no author', { author_name: undefined }],
    ['has no cover', { cover_i: undefined }],
    ['had a cover that was removed', { cover_i: -1 }],
  ])('ignores a book that %s', async (_case, changes) => {
    library.setResults([result(changes)]);
    const { id } = await createBook();
    expect((await findCover(id)).cover).toBeNull();
    expect(downloads()).toEqual([]);
    expect(await searchOf(id)).toMatchObject({
      status: 'not_found',
      attempts: 0,
      nextAttemptAt: null,
    });
  });

  it('never guesses for a book without an author', async () => {
    const { id } = await createBook({ author: null });
    expect((await findCover(id)).cover).toBeNull();
    expect(library.requests).toEqual([]);
    expect((await searchOf(id))?.status).toBe('not_found');
  });

  it('tries the next when a picture cannot be a cover', async () => {
    library.setResults(
      [301, 302, 303].map((cover_i, index) =>
        result({ cover_i, edition_count: 9 - index }),
      ),
    );
    library.pictures.set(301, await drawCover(301, 500, 500));
    library.pictures.set(302, Buffer.from('not a picture'));
    const { id } = await createBook();
    await findCover(id);
    expect((await searchOf(id))?.openLibraryCoverId).toBe(303);
  });

  it('gives up after three pictures', async () => {
    library.setResults(
      [301, 302, 303, 304].map((cover_i, index) =>
        result({ cover_i, edition_count: 9 - index }),
      ),
    );
    library.pictures.set(301, await drawCover(301, 500, 500));
    library.pictures.set(302, await drawCover(302, 100, 150));
    // A real start, without the rest.
    library.pictures.set(303, (await drawCover(303)).subarray(0, 700));
    const { id } = await createBook();
    expect((await findCover(id)).cover).toBeNull();
    expect(downloads()).toHaveLength(3);
    expect((await searchOf(id))?.status).toBe('not_found');
  });

  it('does not download more than 2 MB', async () => {
    library.pictures.set(
      101,
      Buffer.concat([await drawCover(101), Buffer.alloc(2 * 1024 * 1024)]),
    );
    const { id } = await createBook();
    expect((await findCover(id)).cover).toBeNull();
    expect((await searchOf(id))?.status).toBe('not_found');
  });

  it('follows Open Library to where a picture is kept', async () => {
    library.before((url, response) => {
      if (!url.pathname.startsWith('/b/id/101')) return false;
      response.writeHead(302, { location: '/b/id/102-L.jpg' }).end();
      return true;
    });
    const { id } = await createBook();
    expect((await findCover(id)).cover).not.toBeNull();
  });

  it('tries again when the connection is reset', async () => {
    library.before((_url, response) => {
      library.before(() => false);
      response.destroy();
      return true;
    });
    const { id } = await createBook();
    expect((await findCover(id)).cover).not.toBeNull();
  });

  it('leaves a book that has a cover alone', async () => {
    const { id } = await createBook();
    await addPhoto(id);
    const book = await getBook(id);
    expect(await findCover(id)).toEqual(book);
    expect(library.requests).toEqual([]);
  });

  it('leaves a book alone once the user has removed its cover', async () => {
    const { id } = await createBook();
    const { cover } = await findCover(id);
    await send('delete', `/covers/${cover?.id}`).expect(204);
    expect(await searchOf(id)).toMatchObject({
      status: 'manual',
      openLibraryCoverId: null,
    });
    library.reset();
    expect((await findCover(id)).cover).toBeNull();
    expect(library.requests).toEqual([]);
  });

  it('never replaces a photo that was added meanwhile', async () => {
    const { id } = await createBook();
    library.before(async (url) => {
      if (url.pathname.startsWith('/b/id/')) await addPhoto(id);
      return false;
    });
    const { cover } = await findCover(id);
    expect(await app.prisma.cover.findMany()).toMatchObject([
      { id: cover?.id, deletedAt: null },
    ]);
    expect(await searchOf(id)).toMatchObject({
      status: 'manual',
      openLibraryCoverId: null,
    });
  });

  it('does not bring back a cover that was removed meanwhile', async () => {
    const { id } = await createBook();
    library.before(async (url) => {
      if (!url.pathname.startsWith('/b/id/')) return false;
      await addPhoto(id);
      const { cover } = await getBook(id);
      await send('delete', `/covers/${cover?.id}`).expect(204);
      return false;
    });
    expect((await findCover(id)).cover).toBeNull();
    expect((await searchOf(id))?.status).toBe('manual');
  });

  it.each([
    ['a cover', undefined],
    ['nothing', []],
  ])(
    'forgets that it found %s if the title changed meanwhile',
    async (_case, results) => {
      if (results) library.setResults(results);
      const { id } = await createBook();
      library.before(async () => {
        await send('patch', `/books/${id}`, { title: 'Other' }).expect(200);
        return false;
      });
      expect((await findCover(id)).cover).toBeNull();
      expect(await searchOf(id)).toBeNull();
    },
  );

  it('looks again after the title or author changes', async () => {
    const { id } = await createBook({ author: 'Tobias Renn' });
    expect((await findCover(id)).cover).toBeNull();
    await send('patch', `/books/${id}`, { rating: 3 }).expect(200);
    expect(await searchOf(id)).not.toBeNull();
    await send('patch', `/books/${id}`, { author: AUTHOR }).expect(200);
    expect(await searchOf(id)).toBeNull();
    expect((await findCover(id)).cover).not.toBeNull();
    // What was found stays, because the user may like it.
    await send('patch', `/books/${id}`, { title: 'Other' }).expect(200);
    expect((await searchOf(id))?.status).toBe('found');
  });

  it('waits longer after each failure, up to a day', async () => {
    library.before((_url, response) => {
      response.writeHead(500).end();
      return true;
    });
    const { id } = await createBook();
    for (const [index, hours] of [1, 2, 4, 8, 16, 24, 24].entries()) {
      const before = Date.now();
      expect((await findCover(id)).cover).toBeNull();
      const search = await searchOf(id);
      expect(search).toMatchObject({ status: 'failed', attempts: index + 1 });
      const wait = (search?.nextAttemptAt?.getTime() ?? 0) - before;
      expect(Math.round(wait / 60_000)).toBe(hours * 60);
    }
    library.reset();
    expect((await findCover(id)).cover).not.toBeNull();
  });

  it.each([403, 429])(
    'does not count it as a failure when asked to stop with %i',
    async (status) => {
      library.before((_url, response) => {
        response.writeHead(status).end();
        return true;
      });
      const { id } = await createBook();
      expect((await findCover(id)).cover).toBeNull();
      expect(library.requests).toHaveLength(1);
      expect(await searchOf(id)).toBeNull();
    },
  );
});

describe('a cover that the user adds, without Open Library', () => {
  it('is remembered as theirs', async () => {
    const { id } = await createBook();
    await findCover(id);
    await addPhoto(id);
    expect(await searchOf(id)).toMatchObject({
      status: 'manual',
      openLibraryCoverId: null,
    });
    expect(await app.prisma.cover.count({ where: { deletedAt: null } })).toBe(
      1,
    );
  });
});

describe('PUT /books/:id/open-library-cover', () => {
  it('replaces the cover with the chosen one, whatever its shape', async () => {
    library.pictures.set(102, await drawCover(102, 500, 500));
    const { id } = await createBook();
    await addPhoto(id);
    const coverId = randomUUID();
    const { body } = await choose(id, 102, coverId).expect(200);
    expect(body).toMatchObject({
      id,
      cover: { id: coverId, width: 500, height: 500 },
    });
    expect(downloads()).toEqual(['/b/id/102-L.jpg?default=false']);
    expect(await searchOf(id)).toMatchObject({
      status: 'manual',
      openLibraryCoverId: 102,
    });
    expect(await coverMismatches()).toEqual([]);
  });

  it('can be repeated', async () => {
    const { id } = await createBook();
    const coverId = randomUUID();
    const first = await choose(id, 102, coverId).expect(200);
    const second = await choose(id, 102, coverId).expect(200);
    expect(second.body).toEqual(first.body);
    expect(await app.prisma.cover.count()).toBe(1);
    expect(
      await app.prisma.event.count({ where: { name: 'cover.created' } }),
    ).toBe(1);
  });

  it('refuses a picture that is missing or broken', async () => {
    library.pictures.set(103, Buffer.from('not a picture'));
    library.before((url, response) => {
      if (!url.pathname.startsWith('/b/id/102')) return false;
      response.writeHead(404).end();
      return true;
    });
    const { id } = await createBook();
    await choose(id, 102).expect(400);
    await choose(id, 103).expect(400);
    expect(await app.prisma.cover.count()).toBe(0);
    expect(await searchOf(id)).toBeNull();
  });

  it('says when Open Library does not answer', async () => {
    library.before((_url, response) => {
      response.writeHead(500).end();
      return true;
    });
    const { id } = await createBook();
    await choose(id).expect(503, NOT_AVAILABLE);
  });

  it.each([
    {},
    { coverId: UNKNOWN_ID },
    { openLibraryCoverId: 102 },
    { coverId: 'a', openLibraryCoverId: 102 },
    { coverId: UNKNOWN_ID, openLibraryCoverId: 0 },
    { coverId: UNKNOWN_ID, openLibraryCoverId: 1.5 },
    { coverId: UNKNOWN_ID, openLibraryCoverId: '../102' },
  ])('refuses %j', async (input) => {
    const { id } = await createBook();
    await send('put', `/books/${id}/open-library-cover`, input).expect(400);
    expect(library.requests).toEqual([]);
  });
});

describe('GET /books/:id/cover-choices', () => {
  const choicesOf = async (id: string) => {
    const response = await send('get', `/books/${id}/cover-choices`).expect(
      200,
    );
    return response.body as unknown;
  };

  it('lists the covers of each edition once, starting with the one in use', async () => {
    const { id } = await createBook();
    await choose(id, 104).expect(200);
    expect(await choicesOf(id)).toEqual({
      current: 104,
      items: [104, 101, 102, 103, 105, 106],
    });
    expect(library.requests.at(-1)?.url).toBe(
      '/works/OL1W/editions.json?limit=100',
    );
  });

  it('lists at most 12', async () => {
    library.setEditionCovers([
      -1,
      ...Array.from({ length: 30 }, (_, i) => i + 1),
    ]);
    const { id } = await createBook();
    const { current, items } = (await choicesOf(id)) as {
      current: null;
      items: number[];
    };
    expect(current).toBeNull();
    expect(items).toEqual([101, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it.each([
    ['is not known', { author: 'Tobias Renn' }],
    ['has no author', { author: null }],
  ])('lists none for a book that %s', async (_case, input) => {
    const { id } = await createBook(input);
    expect(await choicesOf(id)).toEqual({ current: null, items: [] });
  });

  it('does not mark a photo', async () => {
    const { id } = await createBook();
    await findCover(id);
    await addPhoto(id);
    expect(await choicesOf(id)).toMatchObject({ current: null });
  });
});

describe('GET /book-covers/previews/:coverId', () => {
  const preview = (id: string | number = 102) =>
    send('get', `/book-covers/previews/${id}`);

  it('passes on a medium picture', async () => {
    const picture = await drawCover(102);
    const response = await preview().expect(200);
    expect(response.body).toEqual(picture);
    expect(response.headers).toMatchObject({
      'content-type': 'image/jpeg',
      'cache-control': 'private, max-age=86400',
      'x-content-type-options': 'nosniff',
    });
    expect(downloads()).toEqual(['/b/id/102-M.jpg?default=false']);
    expect(await app.prisma.cover.count()).toBe(0);
  });

  it('refuses what is not a JPEG, or is over 500 KB', async () => {
    library.pictures.set(102, Buffer.from('<script>alert(1)</script>'));
    await preview().expect(404);
    library.pictures.set(
      102,
      Buffer.concat([await drawCover(102), Buffer.alloc(500 * 1024)]),
    );
    await preview().expect(404);
  });

  it.each(['0', '-1', '1.5', 'a', '99999999999', '..%2F102'])(
    'refuses %s',
    async (id) => {
      await preview(id).expect(400);
      expect(library.requests).toEqual([]);
    },
  );
});

describe('POST /book-covers/search', () => {
  const search = (title: unknown) =>
    send('post', '/book-covers/search', { title });

  it('returns what tells books apart', async () => {
    const { body } = await search('lantern').expect(200);
    expect(body).toEqual({
      items: [
        {
          key: '/works/OL1W',
          title: TITLE,
          author: AUTHOR,
          year: 1987,
          pageCount: 312,
          openLibraryCoverId: 101,
        },
        {
          key: '/works/OL2W',
          title: 'The Lantern Keepers of Sandmouth',
          author: 'Tobias Renn and Ada Quill',
          year: 2011,
          pageCount: null,
          openLibraryCoverId: 201,
        },
        {
          key: '/works/OL3W',
          title: 'Lanterns at Low Tide',
          author: 'Ines Marlow',
          year: 1999,
          pageCount: null,
          openLibraryCoverId: null,
        },
      ],
    });
    expect(searches()[0]?.get('limit')).toBe('8');
    expect(searches()[0]?.has('author')).toBe(false);
    expect(await app.prisma.event.count()).toBe(0);
  });

  it('can only return what can become a book', async () => {
    const authors = Array.from({ length: 30 }, () => 'Mara Ellwood');
    library.setResults([
      result({ title: `Lantern ${'a'.repeat(500)}` }),
      result({ author_name: authors }),
      result({ author_name: undefined }),
    ]);
    const { body } = await search('lantern').expect(200);
    const { items } = body as { items: { author: string | null }[] };
    expect(items.map(({ author }) => author)).toEqual([AUTHOR, null]);
  });

  it('leaves out an edition that belongs to no work', async () => {
    library.setResults([result({ key: '/works/OL9M' }), LANTERNS]);
    const { body } = await search('lantern').expect(200);
    const { items } = body as { items: { key: string }[] };
    expect(items.map(({ key }) => key)).toEqual(['/works/OL1W']);
  });

  it.each([undefined, '', 'ab', '  ab  ', 'a'.repeat(501), 42])(
    'refuses the title %j',
    async (title) => {
      await search(title).expect(400);
      expect(library.requests).toEqual([]);
    },
  );

  it('waits a second between searches, as Open Library asks', async () => {
    OpenLibrary.pause = 150;
    const startedAt = Date.now();
    await Promise.all([1, 2, 3].map(() => search('lantern').expect(200)));
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(295);
  });
});

/** Ways for Open Library to fail, some of which repeat the title. */
const failures: [string, (response: ServerResponse) => unknown][] = [
  ['refuses', (response) => response.writeHead(403).end(TITLE)],
  ['is broken', (response) => response.writeHead(500).end(TITLE)],
  ['closes the connection', (response) => response.destroy()],
  ['does not send JSON', (response) => response.end(TITLE)],
  [
    'answers in another form',
    (response) => response.end(JSON.stringify({ docs: [{ title: TITLE }] })),
  ],
  [
    'sends a key that is not one',
    (response) =>
      response.end(JSON.stringify({ docs: [result({ key: '/../../x' })] })),
  ],
];

describe('when Open Library fails', () => {
  const PRIVATE = /lantern|keepers|ellwood/i;
  const reports: string[] = [];
  let lines: string[];

  // Uses the real Sentry library, because what it collects can change.
  startErrorReports('https://key@example.com/42');
  Sentry.getClient()?.on('beforeEnvelope', (envelope) => {
    reports.push(JSON.stringify(envelope));
  });
  // Nothing may leave this computer.
  const transport = Sentry.getClient()?.getTransport();
  if (transport) transport.send = () => Promise.resolve({});

  beforeEach(() => {
    reports.length = 0;
    lines = [];
    for (const stream of [process.stdout, process.stderr]) {
      vi.spyOn(stream, 'write').mockImplementation((text) => {
        lines.push(String(text));
        return true;
      });
    }
    Logger.overrideLogger(new CloudLogger('my-project'));
  });
  afterEach(() => Logger.overrideLogger(false));
  afterAll(async () => {
    await Sentry.close();
  });

  it.each(failures)(
    'and %s, says only that, without the title or author',
    async (_case, answer) => {
      library.before((_url, response) => {
        answer(response);
        return true;
      });
      await send('post', '/book-covers/search', { title: TITLE }).expect(
        503,
        NOT_AVAILABLE,
      );
      const { id } = await createBook();
      await send('get', `/books/${id}/cover-choices`).expect(
        503,
        NOT_AVAILABLE,
      );
      await findCover(id);
      expect(lines.join()).toContain('Open Library ');
      expect(lines.join()).not.toMatch(PRIVATE);
      expect(reports.join()).not.toMatch(PRIVATE);
    },
  );

  it('stops waiting', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockImplementationOnce(() =>
      AbortSignal.abort(new DOMException('Too long', 'TimeoutError')),
    );
    await send('post', '/book-covers/search', { title: TITLE }).expect(503);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(5000);
    expect(lines.join()).toContain('took too long');
    expect(library.requests).toEqual([]);
  });

  it('spends at most 12 seconds on one book', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockImplementationOnce(() =>
      AbortSignal.abort(new DOMException('Too long', 'TimeoutError')),
    );
    const { id } = await createBook();
    await findCover(id);
    expect(AbortSignal.timeout).toHaveBeenNthCalledWith(1, 12_000);
    expect((await searchOf(id))?.status).toBe('failed');
  });
});
