import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

type Book = {
  id: string;
  title: string;
  areaIds: string[];
  archivedAt: string | null;
};

const YESTERDAY = '2026-07-01';
const TODAY = '2026-07-02';
const TOMORROW = '2026-07-03';

// Only the date, because the database client needs working timers. This runs
// before the app's own setup, so that the session is valid at this time.
const setTime = (now: string) =>
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
beforeEach(() => void setTime(`${TODAY}T12:00:00Z`));
afterEach(() => void vi.useRealTimers());

const app = useSignedInApp();
const { send } = app;

async function create(input: object = {}) {
  const { body } = await send('post', '/books', {
    title: 'Dune',
    ...input,
  }).expect(201);
  return body as Book;
}

async function update(id: string, input: object) {
  const { body } = await send('patch', `/books/${id}`, input).expect(200);
  return body as Book;
}

async function getBook(id: string) {
  const { body } = await send('get', `/books/${id}`).expect(200);
  return body as Book;
}

async function list(query = '') {
  const { body } = await send('get', `/books${query}`).expect(200);
  return (body as { items: Book[] }).items;
}

const titles = async (query = '') =>
  (await list(query)).map(({ title }) => title);

async function createArea(name = 'Home') {
  const { body } = await send('post', '/areas', { name }).expect(201);
  return (body as { id: string }).id;
}

const archive = (path: string) => send('post', `${path}/archive`).expect(200);

/** Each book is a minute newer than the one before. */
async function addBooks(books: Record<string, object>) {
  let minutes = 0;
  for (const [title, input] of Object.entries(books)) {
    const { id } = await create({ title, ...input });
    const createdAt = new Date(Date.UTC(2026, 0, 1, 0, minutes++));
    await app.prisma.book.update({ where: { id }, data: { createdAt } });
  }
}

async function archiveBook(title: string) {
  const { id } = await app.prisma.book.findFirstOrThrow({ where: { title } });
  await archive(`/books/${id}`);
}

it('requires sign-in', () => app.sendSignedOut('get', '/books').expect(401));

it('creates a book from only a title', async () => {
  const book = await create({ title: '  Dune ' });
  expect(book).toEqual({
    id: expect.any(String),
    title: 'Dune',
    author: null,
    description: null,
    status: 'want_to_read',
    rating: null,
    startDate: null,
    finishDate: null,
    areaIds: [],
    images: [],
    cover: null,
    attachments: [],
    archivedAt: null,
    createdAt: expect.any(String),
    updatedAt: expect.any(String),
  });
  expect(await list()).toEqual([book]);
  expect(await getBook(book.id)).toEqual(book);
});

it('saves every field when creating and editing', async () => {
  const fields = {
    title: 'Dune',
    author: 'Frank Herbert',
    description: '**Good**',
    status: 'read',
    rating: 5,
    startDate: '2026-01-31',
    finishDate: '2028-02-29',
    areaIds: [await createArea()],
  };
  const created = await create(fields);
  expect(created).toMatchObject(fields);

  const changes = {
    title: 'Emma',
    author: null,
    description: null,
    status: 'want_to_read',
    rating: null,
    startDate: null,
    finishDate: null,
    areaIds: [],
  };
  const updated = await update(created.id, changes);
  expect(updated).toMatchObject(changes);
  expect(await getBook(created.id)).toEqual(updated);
});

it('leaves omitted fields unchanged', async () => {
  const book = await create({
    author: 'Frank Herbert',
    description: 'Good',
    status: 'read',
    rating: 4,
    startDate: YESTERDAY,
    finishDate: TODAY,
    areaIds: [await createArea()],
  });
  expect(await update(book.id, { title: 'Emma' })).toEqual({
    ...book,
    title: 'Emma',
    updatedAt: expect.any(String),
  });
});

it.each([
  ['a blank title', { title: '   ' }, 'title'],
  ['a null title', { title: null }, 'title'],
  ['an overlong title', { title: 'a'.repeat(501) }, 'title'],
  ['a blank author', { author: ' ' }, 'author'],
  ['an overlong author', { author: 'a'.repeat(201) }, 'author'],
  [
    'an overlong description',
    { description: 'a'.repeat(20_001) },
    'description',
  ],
  ['an unknown status', { status: 'paused' }, 'status'],
  ['a null status', { status: null }, 'status'],
  ['a rating of 0', { rating: 0 }, 'rating'],
  ['a rating of 6', { rating: 6 }, 'rating'],
  ['half a star', { rating: 3.5 }, 'rating'],
  ['a rating as text', { rating: '5' }, 'rating'],
  ['a date with a time', { startDate: `${TODAY}T00:00:00Z` }, 'startDate'],
  ['a date that does not exist', { finishDate: '2026-02-30' }, 'finishDate'],
  [
    'a finish date but not read',
    { status: 'reading', finishDate: TODAY },
    'finishDate',
  ],
  [
    'a finish date before the start date',
    { status: 'read', startDate: TODAY, finishDate: YESTERDAY },
    'finishDate',
  ],
  ['null areas', { areaIds: null }, 'areaIds'],
  ['areas that are not a list', { areaIds: UNKNOWN_ID }, 'areaIds'],
  ['too many areas', { areaIds: Array(101).fill(UNKNOWN_ID) }, 'areaIds'],
  ['a project', { projectId: null }, 'projectId'],
  ['an unknown field', { userId: UNKNOWN_ID }, 'userId'],
])('rejects %s', async (_, input, field) => {
  const rejected = { fields: [{ field }] };
  const body = { title: 'Dune', ...input };
  const created = await send('post', '/books', body).expect(400);
  expect(created.body).toMatchObject(rejected);
  expect(await list()).toEqual([]);

  const book = await create();
  const updated = await send('patch', `/books/${book.id}`, input).expect(400);
  expect(updated.body).toMatchObject(rejected);
  expect(await getBook(book.id)).toEqual(book);
});

it('needs a title', async () => {
  const { body } = await send('post', '/books', {}).expect(400);
  expect(body).toMatchObject({ fields: [{ field: 'title' }] });
});

describe('dates', () => {
  it('are filled in as the book is read, and the finish is removed', async () => {
    const { id } = await create();
    setTime(`${YESTERDAY}T12:00:00Z`);
    expect(await update(id, { status: 'reading' })).toMatchObject({
      startDate: YESTERDAY,
      finishDate: null,
    });
    setTime(`${TODAY}T12:00:00Z`);
    expect(await update(id, { status: 'read' })).toMatchObject({
      startDate: YESTERDAY,
      finishDate: TODAY,
    });
    expect(await update(id, { status: 'reading' })).toMatchObject({
      startDate: YESTERDAY,
      finishDate: null,
    });
  });

  it('are filled in for a new book', async () => {
    expect(await create({ status: 'reading' })).toMatchObject({
      startDate: TODAY,
    });
    expect(await create({ status: 'read' })).toMatchObject({
      startDate: null,
      finishDate: TODAY,
    });
  });

  it("use the user's time zone", async () => {
    // In summer, midnight in London is 23:00 UTC.
    setTime(`${TODAY}T23:00:00Z`);
    expect(await create({ status: 'reading' })).toMatchObject({
      startDate: TOMORROW,
    });
  });

  it('stay in order when two changes arrive together', async () => {
    const { id } = await create({ status: 'read', finishDate: null });
    const responses = await Promise.all([
      send('patch', `/books/${id}`, { startDate: TODAY }),
      send('patch', `/books/${id}`, { finishDate: YESTERDAY }),
    ]);
    // Whichever comes second would break the rule.
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 400]);
  });
});

describe('areas', () => {
  it('are sorted by name, and replaced together', async () => {
    const work = await createArea('Work');
    const faith = await createArea('faith');
    const home = await createArea('Home');
    const book = await create({ areaIds: [work, faith] });
    expect(book.areaIds).toEqual([faith, work]);
    const updated = await update(book.id, { areaIds: [work, home] });
    expect(updated.areaIds).toEqual([home, work]);
    expect(await list()).toEqual([updated]);
    expect((await update(book.id, { areaIds: [] })).areaIds).toEqual([]);
  });

  it('ignore repeats', async () => {
    const id = await createArea();
    const areaIds = [id, id, id.toUpperCase()];
    const book = await create({ areaIds });
    expect(book.areaIds).toEqual([id]);
    expect((await update(book.id, { areaIds })).areaIds).toEqual([id]);
  });

  it.each([
    ['malformed', () => 'nope'],
    ['missing', () => UNKNOWN_ID],
    ["another user's", () => app.others.areas],
    [
      'archived',
      async () => {
        const id = await createArea();
        await archive(`/areas/${id}`);
        return id;
      },
    ],
  ])('cannot include one that is %s', async (_, getId) => {
    const book = await create({ areaIds: [await createArea()] });
    const input = { areaIds: [...book.areaIds, await getId()] };
    const rejected = { fields: [{ field: 'areaIds' }] };
    const created = await send('post', '/books', {
      title: 'Emma',
      ...input,
    }).expect(400);
    expect(created.body).toMatchObject(rejected);
    const updated = await send('patch', `/books/${book.id}`, input).expect(400);
    expect(updated.body).toMatchObject(rejected);
    expect(await list()).toEqual([book]);
  });

  it('are unaffected by archiving one', async () => {
    const archived = await createArea('Home');
    const book = await create({ areaIds: [archived] });
    await archive(`/areas/${archived}`);
    expect(await getBook(book.id)).toEqual(book);

    // The book may stay there while another area is added.
    const areaIds = [archived, await createArea('Work')];
    expect((await update(book.id, { areaIds })).areaIds).toEqual(areaIds);
  });
});

describe('views', () => {
  it('show the books with a status, or that are archived', async () => {
    await addBooks({
      Wanted: {},
      'Wanted, newer': {},
      'Started first': { status: 'reading', startDate: YESTERDAY },
      'Started last': { status: 'reading', startDate: TODAY },
      'Start unknown': { status: 'reading', startDate: null },
      'Finished last': { status: 'read', finishDate: TODAY },
      'Finished first': { status: 'read', finishDate: YESTERDAY },
      'Finish unknown': { status: 'read', finishDate: null },
      Archived: { status: 'reading' },
    });
    await archiveBook('Archived');
    expect(await titles('?view=want_to_read')).toEqual([
      'Wanted, newer',
      'Wanted',
    ]);
    expect(await titles('?view=reading')).toEqual([
      'Started last',
      'Started first',
      'Start unknown',
    ]);
    expect(await titles('?view=read')).toEqual([
      'Finished last',
      'Finished first',
      'Finish unknown',
    ]);
    expect(await titles('?view=archived')).toEqual(['Archived']);
    expect(await titles('?view=active')).toHaveLength(8);
    expect(await titles()).toHaveLength(9);
  });

  it('can be limited to an area', async () => {
    const [home, work] = [await createArea('Home'), await createArea('Work')];
    await addBooks({
      Both: { areaIds: [home, work] },
      Work: { areaIds: [work], status: 'reading' },
      Neither: {},
    });
    expect(await titles(`?areaId=${work}`)).toEqual(['Work', 'Both']);
    expect(await titles(`?areaId=${work}&view=reading`)).toEqual(['Work']);
    expect(await titles(`?areaId=${home}`)).toEqual(['Both']);
    await app.prisma.bookArea.create({
      data: { bookId: app.others.books, areaId: app.others.areas },
    });
    expect(await titles(`?areaId=${app.others.areas}`)).toEqual([]);
  });

  // Ties are newest first, and empty values are last in both directions.
  it.each([
    ['title', 'Apple banana cherry', 'cherry banana Apple'],
    ['author', 'banana Apple cherry', 'Apple banana cherry'],
    ['status', 'cherry Apple banana', 'banana Apple cherry'],
    ['rating', 'Apple banana cherry', 'banana Apple cherry'],
    ['startDate', 'banana Apple cherry', 'Apple banana cherry'],
    ['finishDate', 'banana cherry Apple', 'banana cherry Apple'],
  ])('can be sorted by %s', async (sort, ascending, descending) => {
    await addBooks({
      banana: {
        author: 'austen',
        status: 'read',
        rating: 5,
        startDate: YESTERDAY,
      },
      Apple: {
        author: 'Brontë',
        status: 'reading',
        rating: 2,
        startDate: TODAY,
      },
      cherry: {},
    });
    expect(await titles(`?sort=${sort}`)).toEqual(ascending.split(' '));
    expect(await titles(`?sort=${sort}&direction=desc`)).toEqual(
      descending.split(' '),
    );
  });

  it.each([
    ['view', '?view=inbox'],
    ['areaId', '?areaId=nope'],
    ['sort', '?sort=area'],
    ['direction', '?sort=title&direction=up'],
  ])('reject an invalid %s', async (field, query) => {
    const { body } = await send('get', `/books${query}`).expect(400);
    expect(body).toMatchObject({ fields: [{ field }] });
  });
});

describe('archiving', () => {
  it('keeps the original time when repeated', async () => {
    const { id } = await create();
    const first = await archive(`/books/${id}`);
    expect(first.body.archivedAt).toEqual(expect.any(String));
    setTime(`${TOMORROW}T12:00:00Z`);
    const second = await archive(`/books/${id}`);
    expect(second.body).toEqual(first.body);
    expect(await getBook(id)).toEqual(first.body);
  });

  it('can be undone, and does nothing the second time', async () => {
    const { id } = await create();
    await archive(`/books/${id}`);
    const first = await send('post', `/books/${id}/restore`).expect(200);
    expect(first.body.archivedAt).toBeNull();
    const second = await send('post', `/books/${id}/restore`).expect(200);
    expect(second.body).toEqual(first.body);
  });

  it('is the only way to remove a book', async () => {
    const { id } = await create();
    await send('delete', `/books/${id}`).expect(404);
    expect(await list()).toHaveLength(1);
  });
});

describe('the database', () => {
  it('blocks deleting an area that has a book in it', async () => {
    const id = await createArea();
    await create({ areaIds: [id] });
    await expect(
      app.prisma.area.delete({ where: { id } }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it.each([
    { rating: 6 },
    { finishDate: new Date(TODAY) },
    {
      status: 'read' as const,
      startDate: new Date(TODAY),
      finishDate: new Date(YESTERDAY),
    },
  ])('refuses %j', async (data) => {
    const book = await create();
    await expect(
      app.prisma.book.update({ where: { id: book.id }, data }),
    ).rejects.toThrow();
    expect(await getBook(book.id)).toEqual(book);
  });
});

describe.each([
  ['get', '', undefined],
  ['patch', '', { title: 'Changed' }],
  ['post', '/archive', undefined],
  ['post', '/restore', undefined],
] as const)('%s /books/:id%s', (method, action, body) => {
  it('returns 404 for a missing book', () =>
    send(method, `/books/${UNKNOWN_ID}${action}`, body).expect(404));

  it("returns 404 for another user's book and leaves it alone", async () => {
    const where = { id: app.others.books };
    const before = await app.prisma.book.findUnique({ where });
    await send(method, `/books/${where.id}${action}`, body).expect(404);
    expect(before).not.toBeNull();
    expect(await app.prisma.book.findUnique({ where })).toEqual(before);
  });

  it('returns 400 for a malformed ID', () =>
    send(method, `/books/nope${action}`, body).expect(400));
});
