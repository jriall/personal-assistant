import { randomUUID } from 'node:crypto';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import sharp from 'sharp';
import { AttachmentStorage } from '../src/attachments/attachment-storage.js';
import { EventsService } from '../src/events/events.service.js';
import { ImageStorage } from '../src/images/image-storage.js';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

const app = useSignedInApp();
const { send } = app;

type Item = Record<string, unknown> & { id: string };
type Data = {
  changes?: Record<string, object>;
  state: Record<string, unknown>;
};

const PRIVATE = 'Zanzibar';

const findMismatches = async () =>
  (
    await app.prisma.$queryRaw<{ item_id: string }[]>`
      SELECT m.item_id FROM event_mismatches m
      JOIN item_states i ON i.item_id = m.item_id
      WHERE i.user_id = ${app.ownerId}::uuid`
  ).map(({ item_id }) => item_id);

// The view works out an item's state in SQL, so this also checks that it agrees
// with the services.
afterEach(async () => {
  expect(await findMismatches()).toEqual([]);
});

const findEvents = async (itemId?: string) =>
  (
    await app.prisma.event.findMany({
      where: { itemId },
      orderBy: { id: 'asc' },
    })
  ).map((event) => ({ ...event, data: event.data as Data }));

async function create(path: string, input: object) {
  const { body } = await send('post', path, input).expect(201);
  return body as Item;
}

async function change(path: string, input: object) {
  const { body } = await send('patch', path, input).expect(200);
  return body as Item;
}

/** What events also say about a task, which is empty unless it repeats. */
const NOT_RECURRING = {
  recurringTaskId: null,
  occurrence: null,
  scheduledOn: null,
  finishedOn: null,
  withdrawnAt: null,
};

/** What an event should say about an item that the API returned. */
function stateOf(item: Item) {
  const text = ['title', 'name', 'author', 'description'];
  const ignored = [
    'id',
    'cover',
    'images',
    'attachments',
    'updatedAt',
    'recurrence',
    'nextDate',
    'nextAge',
  ];
  return Object.fromEntries(
    Object.entries(item)
      .filter(([field]) => !ignored.includes(field))
      .map(([field, value]) =>
        text.includes(field)
          ? [`${field}Length`, ((value as string | null) ?? '').length]
          : [field, value],
      ),
  );
}

describe.each([
  {
    type: 'task',
    input: { title: PRIVATE, dueDate: '2026-01-31', priority: 'high' },
    update: { action: 'scheduled', status: 'done', description: PRIVATE },
    changed: ['action', 'completedAt', 'descriptionLength', 'status'],
  },
  {
    type: 'project',
    input: { name: PRIVATE, dueDate: '2026-01-31' },
    update: { status: 'in_progress', dueDate: null },
    changed: ['dueDate', 'status'],
  },
  {
    type: 'area',
    input: { name: PRIVATE },
    update: { name: `${PRIVATE}!` },
    changed: ['nameLength'],
  },
  {
    type: 'book',
    input: { title: PRIVATE, author: PRIVATE },
    // The API fills in the finish date.
    update: { status: 'read', rating: 5, startDate: '2020-01-01' },
    changed: ['finishDate', 'rating', 'startDate', 'status'],
  },
  {
    type: 'note',
    input: { title: PRIVATE },
    update: { description: PRIVATE },
    changed: ['descriptionLength'],
  },
  {
    type: 'birthday',
    input: { name: PRIVATE, day: 3, month: 7 },
    update: { day: 4, year: 1990 },
    changed: ['day', 'year'],
  },
])('the events of a $type', ({ type, input, update, changed }) => {
  it('match what was saved after each kind of change', async () => {
    const created = await create(`/${type}s`, input);
    const path = `/${type}s/${created.id}`;
    const updated = await change(path, update);
    const archived = (await send('post', `${path}/archive`)).body as Item;
    const restored = (await send('post', `${path}/restore`)).body as Item;

    const events = await findEvents(created.id);
    expect(events.map(({ name }) => name)).toEqual([
      `${type}.created`,
      `${type}.updated`,
      `${type}.archived`,
      `${type}.restored`,
    ]);
    const states = [created, updated, archived, restored].map((item) => ({
      ...stateOf(item),
      ...(type === 'task' && NOT_RECURRING),
    }));
    expect(events.map(({ data }) => data.state)).toEqual(states);
    expect(events[0]?.data).not.toHaveProperty('changes');
    // A migration that replaces the view can leave a type out by mistake, which
    // would look the same as having no mismatches.
    expect(
      await app.prisma.$queryRaw`
        SELECT state FROM item_states WHERE item_id = ${created.id}::uuid`,
    ).toEqual([{ state: states[3] }]);
    expect(Object.keys(events[1]?.data.changes ?? {}).sort()).toEqual(changed);
    const { archivedAt } = archived;
    expect(events[2]?.data.changes).toEqual({
      archivedAt: { from: null, to: archivedAt },
    });
    expect(events[3]?.data.changes).toEqual({
      archivedAt: { from: archivedAt, to: null },
    });
    for (const event of events) {
      expect(event).toMatchObject({ itemType: type, itemId: created.id });
    }
  });

  it('never hold what the user wrote', async () => {
    const { id } = await create(`/${type}s`, input);
    await change(`/${type}s/${id}`, update);
    const rows = await app.prisma.$queryRaw<{ row: string }[]>`
      SELECT events::text AS row FROM events`;
    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain(PRIVATE);
  });

  it('leave out changes that did nothing or were refused', async () => {
    const { id } = await create(`/${type}s`, input);
    const path = `/${type}s/${id}`;
    await change(path, input);
    await send('post', `${path}/restore`).expect(200);
    await send('patch', path, { status: 'nope', name: '' }).expect(400);
    await send('post', `/${type}s/${UNKNOWN_ID}/archive`).expect(404);
    expect(await findEvents()).toHaveLength(1);
  });
});

it('counts text in the same way as the database', async () => {
  const title = 'Café 👩‍🚀 你好';
  const { id } = await create('/tasks', { title });
  const [event] = await findEvents(id);
  expect(event?.data.state).toMatchObject({ titleLength: title.length });
});

it('can find changes that were not recorded', async () => {
  const { id } = await create('/tasks', { title: 'A' });
  const { id: bookId } = await create('/books', { title: 'A' });
  const area = await create('/areas', { name: 'A' });
  const { userId } = await app.prisma.task.update({
    where: { id },
    data: { status: 'in_progress' },
  });
  const link = { bookId, areaId: area.id };
  await app.prisma.bookArea.create({ data: link });
  const note = await app.prisma.note.create({ data: { userId, title: 'A' } });
  expect((await findMismatches()).sort()).toEqual([id, bookId, note.id].sort());

  await app.prisma.note.delete({ where: { id: note.id } });
  await app.prisma.bookArea.delete({ where: { bookId_areaId: link } });
  await app.prisma.task.update({
    where: { id },
    data: { status: 'not_started' },
  });
});

it('notices new text of the same length', async () => {
  const { id } = await create('/tasks', { title: 'Buy tea' });
  await change(`/tasks/${id}`, { title: 'Buy ink' });
  const [, event] = await findEvents(id);
  expect(event?.data.changes).toEqual({
    titleLength: { from: 7, to: 7 },
  });
});

it('does not count an empty description as a change from none', async () => {
  const { id } = await create('/tasks', { title: 'A' });
  await change(`/tasks/${id}`, { description: '' });
  expect(await findEvents(id)).toHaveLength(1);
});

it.each(['task', 'note'])(
  "leaves the area of a %s in a project to the project's own events",
  async (type) => {
    const [home, work] = [
      await create('/areas', { name: 'Home' }),
      await create('/areas', { name: 'Work' }),
    ];
    const project = await create('/projects', { name: 'A', areaId: home.id });
    const input = { title: 'A', projectId: project.id };
    const { id } = await create(`/${type}s`, input);
    await change(`/projects/${project.id}`, { areaId: work.id });
    await change(`/${type}s/${id}`, { title: 'B!' });

    const [created, updated] = await findEvents(id);
    const place = { projectId: project.id, areaId: null };
    expect(created?.data.state).toMatchObject(place);
    expect(updated?.data.changes).toEqual({ titleLength: { from: 1, to: 2 } });
    const [, moved] = await findEvents(project.id);
    expect(moved?.data.changes).toEqual({
      areaId: { from: home.id, to: work.id },
    });
  },
);

it("records a book's areas, whatever order they are sent in", async () => {
  const first = await create('/areas', { name: 'B' });
  const second = await create('/areas', { name: 'A' });
  const both = [first.id, second.id].sort();
  const { id } = await create('/books', { title: 'A', areaIds: [first.id] });
  await change(`/books/${id}`, { areaIds: both });
  await change(`/books/${id}`, { areaIds: both.toReversed() });
  const events = await findEvents(id);
  expect(events).toHaveLength(2);
  expect(events[1]?.data.changes).toEqual({
    areaIds: { from: [first.id], to: both },
  });
});

describe('images', () => {
  beforeAll(() => {
    vi.spyOn(ImageStorage.prototype, 'save').mockResolvedValue(undefined);
    vi.spyOn(ImageStorage.prototype, 'remove').mockResolvedValue(undefined);
  });
  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('are recorded once when added and once when deleted', async () => {
    const task = await create('/tasks', { title: 'A' });
    const file = await sharp({
      create: { width: 6, height: 4, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    const path = `/images/${UNKNOWN_ID}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      await app
        .sendSignedOut('put', `${path}?itemType=task&itemId=${task.id}`)
        .auth(app.token, { type: 'bearer' })
        .attach('file', file, 'a.png')
        .expect(200);
    }
    await send('delete', path).expect(204);
    await send('delete', path).expect(204);

    const events = await findEvents(UNKNOWN_ID);
    expect(events.map(({ name }) => name)).toEqual([
      'image.created',
      'image.deleted',
    ]);
    const { sizeBytes, createdAt, deletedAt } =
      await app.prisma.image.findUniqueOrThrow({ where: { id: UNKNOWN_ID } });
    const state = {
      taskId: task.id,
      projectId: null,
      areaId: null,
      bookId: null,
      noteId: null,
      width: 6,
      height: 4,
      sizeBytes,
      createdAt: createdAt.toISOString(),
      deletedAt: null,
    };
    expect(events[0]?.data).toEqual({ state });
    const to = deletedAt?.toISOString();
    expect(events[1]?.data).toEqual({
      changes: { deletedAt: { from: null, to } },
      state: { ...state, deletedAt: to },
    });
  });
});

describe('covers', () => {
  beforeAll(() => {
    vi.spyOn(ImageStorage.prototype, 'save').mockResolvedValue(undefined);
    vi.spyOn(ImageStorage.prototype, 'remove').mockResolvedValue(undefined);
  });
  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('are recorded when added, moved, replaced and removed', async () => {
    const note = await create('/notes', { title: 'A' });
    const file = await sharp({
      create: { width: 6, height: 4, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    const [first, second] = [randomUUID(), randomUUID()];
    const add = (id: string) =>
      app
        .sendSignedOut('put', `/covers/${id}?itemType=note&itemId=${note.id}`)
        .auth(app.token, { type: 'bearer' })
        .attach('file', file, 'a.png')
        .expect(200);
    // Only what changes something is recorded.
    await add(first);
    await add(first);
    await change(`/covers/${first}`, { position: 20 });
    await change(`/covers/${first}`, { position: 20 });
    await add(second);
    await send('delete', `/covers/${second}`).expect(204);
    await send('delete', `/covers/${second}`).expect(204);

    const events = await findEvents(first);
    expect(events.map(({ name }) => name)).toEqual([
      'cover.created',
      'cover.updated',
      'cover.deleted',
    ]);
    const { sizeBytes, createdAt, deletedAt } =
      await app.prisma.cover.findUniqueOrThrow({ where: { id: first } });
    const state = {
      projectId: null,
      areaId: null,
      bookId: null,
      noteId: note.id,
      width: 6,
      height: 4,
      sizeBytes,
      position: 50,
      createdAt: createdAt.toISOString(),
      deletedAt: null,
    };
    const to = deletedAt?.toISOString();
    expect(events.map(({ data }) => data)).toEqual([
      { state },
      {
        changes: { position: { from: 50, to: 20 } },
        state: { ...state, position: 20 },
      },
      {
        changes: { deletedAt: { from: null, to } },
        state: { ...state, position: 20, deletedAt: to },
      },
    ]);
    const later = await findEvents(second);
    expect(later.map(({ name }) => name)).toEqual([
      'cover.created',
      'cover.deleted',
    ]);
    // Replacing is one request that did both.
    expect(later[0]?.requestId).toBe(events[2]?.requestId);
  });

  it('say which book they are on', async () => {
    const book = await create('/books', { title: PRIVATE });
    const file = await sharp({
      create: { width: 4, height: 6, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    const id = randomUUID();
    await app
      .sendSignedOut('put', `/covers/${id}?itemType=book&itemId=${book.id}`)
      .auth(app.token, { type: 'bearer' })
      .attach('file', file, 'a.png')
      .expect(200);
    const [event] = await findEvents(id);
    expect(event?.data).toMatchObject({
      state: { bookId: book.id, noteId: null },
    });
  });
});

describe('attachments', () => {
  beforeAll(() => {
    vi.spyOn(AttachmentStorage.prototype, 'save').mockResolvedValue(undefined);
    vi.spyOn(AttachmentStorage.prototype, 'remove').mockResolvedValue(
      undefined,
    );
  });
  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('are recorded without their names', async () => {
    const note = await create('/notes', { title: 'A' });
    const path = `/attachments/${UNKNOWN_ID}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      await app
        .sendSignedOut('put', `${path}?itemType=note&itemId=${note.id}`)
        .auth(app.token, { type: 'bearer' })
        .field('name', `${PRIVATE} 😀.pdf`)
        .attach('file', Buffer.from('%PDF-1.7'), 'a.pdf')
        .expect(200);
    }
    await send('delete', path).expect(204);
    await send('delete', path).expect(204);

    const events = await findEvents(UNKNOWN_ID);
    expect(events.map(({ name }) => name)).toEqual([
      'attachment.created',
      'attachment.deleted',
    ]);
    const { createdAt, deletedAt } =
      await app.prisma.attachment.findUniqueOrThrow({
        where: { id: UNKNOWN_ID },
      });
    const state = {
      taskId: null,
      projectId: null,
      areaId: null,
      bookId: null,
      noteId: note.id,
      nameLength: 15,
      mimeType: 'application/pdf',
      sizeBytes: 8,
      createdAt: createdAt.toISOString(),
      deletedAt: null,
    };
    expect(events[0]?.data).toEqual({ state });
    const to = deletedAt?.toISOString();
    expect(events[1]?.data).toEqual({
      changes: { deletedAt: { from: null, to } },
      state: { ...state, deletedAt: to },
    });
    expect(JSON.stringify(events.map(({ data }) => data))).not.toContain(
      PRIVATE,
    );
  });
});

describe('searches', () => {
  const search = (input: object) => send('post', '/search', input).expect(200);

  it('are recorded without what was searched for', async () => {
    await app.prisma.task.createMany({
      data: ['A', 'B'].map((name) => ({
        userId: app.ownerId,
        title: `${PRIVATE} ${name}`,
      })),
    });
    await search({ text: PRIVATE, limit: 1 });
    await search({ text: 'Zanzibat a a' });
    await search({ text: 'nothing' });
    const events = await findEvents();
    const about = { name: 'search.performed', source: 'android', itemId: null };
    expect(events).toMatchObject([about, about, about]);
    expect(events.map(({ data }) => data)).toEqual([
      { textLength: 8, wordCount: 1, resultCount: 2, isFuzzy: false },
      { textLength: 12, wordCount: 2, resultCount: 2, isFuzzy: true },
      { textLength: 7, wordCount: 1, resultCount: 0, isFuzzy: false },
    ]);
    const rows = await app.prisma.$queryRaw`
      SELECT events::text AS row FROM events`;
    expect(JSON.stringify(rows)).not.toMatch(/zanzib/i);
    await app.prisma.task.deleteMany({ where: { userId: app.ownerId } });
  });

  it('are recorded once, however often the results are loaded', async () => {
    await search({ text: 'A', limit: 1, isRefresh: false });
    await search({ text: 'A', limit: 1, offset: 1 });
    await search({ text: 'A', limit: 1, isRefresh: true });
    await send('post', '/search', { text: '' }).expect(400);
    expect(await findEvents()).toHaveLength(1);
  });
});

describe('where a change came from', () => {
  it('is the Android app for a token, with the time zone it sends', async () => {
    const zones = ['Asia/Hong_Kong', PRIVATE, undefined];
    for (const zone of zones) {
      const request = send('post', '/areas', { name: 'A' });
      if (zone) request.set('Time-Zone', zone);
      await request.expect(201);
    }
    const events = await findEvents();
    expect(events.map(({ source }) => source)).toEqual(
      zones.map(() => 'android'),
    );
    expect(events.map(({ deviceTimeZone }) => deviceTimeZone)).toEqual([
      'Asia/Hong_Kong',
      null,
      null,
    ]);
    expect(new Set(events.map(({ requestId }) => requestId)).size).toBe(3);
  });

  it('is the web app for a cookie', async () => {
    await app
      .sendSignedOut('post', '/areas')
      .set('Cookie', `session=${app.token}`)
      .set('Origin', 'http://localhost:3000')
      .send({ name: 'A' })
      .expect(201);
    expect(await findEvents()).toMatchObject([{ source: 'web' }]);
  });
});

it('does not save a change whose event cannot be saved', async () => {
  const task = await create('/tasks', { title: 'Before' });
  const record = vi
    .spyOn(EventsService.prototype, 'record')
    .mockRejectedValue(new Error('Full'));
  try {
    await send('patch', `/tasks/${task.id}`, { title: 'After' }).expect(500);
    await send('post', '/tasks', { title: 'New' }).expect(500);
    expect(record).toHaveBeenCalledTimes(2);
  } finally {
    record.mockRestore();
  }
  const { body } = await send('get', '/tasks').expect(200);
  expect(body).toMatchObject({ items: [task], total: 1 });
});
