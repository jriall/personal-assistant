import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSignedInApp } from './signed-in-app.js';

type Result = {
  type: string;
  id: string;
  title: string;
  excerpt: string | null;
  attachmentNames: string[];
};
type Results = { items: Result[]; total: number; isFuzzy: boolean };

const app = useSignedInApp();

async function add(path: string, input: object) {
  const { body } = await app.send('post', path, input).expect(201);
  return (body as { id: string }).id;
}

async function search(text: string, paging: object = {}) {
  const { body } = await app
    .send('post', '/search', { text, ...paging })
    .expect(200);
  return body as Results;
}

const titles = async (text: string) =>
  (await search(text)).items.map(({ title }) => title);

const archive = (path: string) =>
  app.send('post', `${path}/archive`).expect(200);

it('requires sign-in', () => app.sendSignedOut('post', '/search').expect(401));

it.each([
  ['missing text', {}, 'text'],
  ['blank text', { text: '  ' }, 'text'],
  ['overlong text', { text: 'a'.repeat(201) }, 'text'],
  ['a null character', { text: 'a\0' }, 'text'],
  ['a limit that is too high', { text: 'a', limit: 101 }, 'limit'],
])('rejects %s', async (_, input, field) => {
  const { body } = await app.send('post', '/search', input).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
});

it('finds every type of item, and describes it', async () => {
  const areaId = await add('/areas', { name: 'Paint area' });
  const projectId = await add('/projects', {
    name: 'Paint project',
    areaId,
    status: 'done',
  });
  const task = await add('/tasks', {
    title: 'Paint task',
    projectId,
    status: 'not_doing',
  });
  const note = await add('/notes', { title: 'Paint note', areaId });
  const homeId = await add('/areas', { name: 'Home' });
  const book = await add('/books', {
    title: 'Paint book',
    author: 'A Painter',
    areaIds: [areaId, homeId],
  });
  const birthday = await add('/birthdays', {
    name: 'Paint fan',
    day: 29,
    month: 2,
  });
  const plain = {
    author: null,
    project: null,
    areas: [],
    outcome: null,
    birthday: null,
    archivedAt: null,
    excerpt: null,
    attachmentNames: [],
  };
  const inArea = { ...plain, areas: ['Paint area'] };
  expect(await search('paint')).toEqual({
    items: [
      {
        ...plain,
        type: 'birthday',
        id: birthday,
        title: 'Paint fan',
        birthday: { day: 29, month: 2, year: null },
      },
      {
        ...plain,
        type: 'book',
        id: book,
        title: 'Paint book',
        author: 'A Painter',
        areas: ['Home', 'Paint area'],
      },
      { ...inArea, type: 'note', id: note, title: 'Paint note' },
      {
        ...inArea,
        type: 'task',
        id: task,
        title: 'Paint task',
        project: 'Paint project',
        outcome: 'not_doing',
      },
      {
        ...inArea,
        type: 'project',
        id: projectId,
        title: 'Paint project',
        outcome: 'done',
      },
      { ...plain, type: 'area', id: areaId, title: 'Paint area' },
    ],
    total: 6,
    isFuzzy: false,
  });
});

it("does not find another user's items", async () => {
  expect(await search('private')).toEqual({
    items: [],
    total: 0,
    isFuzzy: false,
  });
  expect(await titles('privat')).toEqual([]);
  expect(await titles('pirvate')).toEqual([]);
});

describe('exact matches', () => {
  it.each([
    ['part of a word', 'aint'],
    ['any capitals', 'PAINT'],
    ['words in any order', 'colours paint'],
    ['words in different places', 'colours farrow'],
    ['text without its accents', 'cafe'],
    ['text with accents that are not there', 'páint'],
    ['accents typed as separate characters', 'cafe\u0301'],
    ['characters with a meaning in SQL patterns', '100%'],
  ])('allow %s', async (_, text) => {
    await add('/notes', {
      title: 'Paint colours',
      description: 'From Farrow, for the Café, 100% matt',
    });
    await add('/notes', { title: 'Something else' });
    const { items, isFuzzy } = await search(text);
    expect(items.map(({ title }) => title)).toEqual(['Paint colours']);
    expect(isFuzzy).toBe(false);
  });

  it('need every word', async () => {
    await add('/tasks', { title: 'Paint the kitchen' });
    expect(await titles('paint xylophone')).toEqual([]);
  });

  it('do not treat symbols as patterns', async () => {
    await add('/tasks', { title: 'Paint' });
    expect(await titles('%')).toEqual([]);
    expect(await titles('_')).toEqual([]);
  });

  it('do not include items that only have it as their project', async () => {
    const projectId = await add('/projects', { name: 'Kitchen' });
    await add('/tasks', { title: 'Paint', projectId });
    expect(await titles('kitchen')).toEqual(['Kitchen']);
  });

  it('put titles first, then active items, then recent changes', async () => {
    await add('/tasks', { title: 'Old title: paint' });
    const id = await add('/tasks', { title: 'Archived title: paint' });
    await archive(`/tasks/${id}`);
    await add('/notes', { title: 'New title: paint' });
    await add('/notes', { title: 'Description', description: 'paint' });
    expect(await titles('paint')).toEqual([
      'New title: paint',
      'Old title: paint',
      'Archived title: paint',
      'Description',
    ]);
  });

  it('show the description only if the title is not enough', async () => {
    await add('/notes', { title: 'Paint', description: '**Blue** walls' });
    expect((await search('paint')).items[0]?.excerpt).toBeNull();
    expect((await search('paint blue')).items[0]?.excerpt).toBe('Blue walls');
  });

  it('show changes at once', async () => {
    const id = await add('/tasks', { title: 'Paint' });
    await app.send('patch', `/tasks/${id}`, { title: 'Tile' }).expect(200);
    expect(await titles('paint')).toEqual([]);
    expect(await titles('tile')).toEqual(['Tile']);
  });
});

describe('fuzzy matches', () => {
  beforeEach(async () => {
    await add('/books', {
      title: 'The Brothers Karamazov',
      author: 'Fyodor Dostoevsky',
    });
    await add('/tasks', { title: 'Book dentist appointment' });
    await add('/tasks', { title: 'Renew passport', description: 'Photograph' });
  });

  it.each([
    ['dostoyevsky', 'The Brothers Karamazov'],
    ['brothrs karamazof', 'The Brothers Karamazov'],
    ['dentsit', 'Book dentist appointment'],
    ['pasport', 'Renew passport'],
    // One word is right, but only in the description.
    ['pasport photo', 'Renew passport'],
  ])('find %s', async (text, title) => {
    const { items, isFuzzy } = await search(text);
    expect(items.map((item) => item.title)).toEqual([title]);
    expect(isFuzzy).toBe(true);
  });

  it('are left out if anything matches exactly', async () => {
    await add('/tasks', { title: 'Pasport' });
    const { items, isFuzzy } = await search('pasport');
    expect(items.map(({ title }) => title)).toEqual(['Pasport']);
    expect(isFuzzy).toBe(false);
  });

  it('put the most similar first', async () => {
    await add('/tasks', { title: 'Passports' });
    await add('/tasks', { title: 'Pass the port' });
    expect((await titles('passporte'))[0]).toBe('Passports');
  });

  it('do not search descriptions', async () => {
    expect(await search('fotograph')).toMatchObject({ total: 0 });
  });
});

it.each([
  ['exact', 'paint'],
  ['fuzzy', 'paintt'],
])('returns %s matches a page at a time', async (_, text) => {
  const { id: userId } = await app.prisma.user.findUniqueOrThrow({
    where: { email: 'owner@example.com' },
  });
  // Items that tie on everything but their ID are the hardest to page through.
  const updatedAt = new Date('2026-07-01T09:00:00Z');
  await app.prisma.task.createMany({
    data: Array.from({ length: 5 }, () => ({
      userId,
      title: 'Paint',
      updatedAt,
    })),
  });
  const pages = [];
  for (const offset of [0, 2, 4, 6]) {
    pages.push(await search(text, { limit: 2, offset }));
  }
  expect(pages.map(({ items }) => items.length)).toEqual([2, 2, 1, 0]);
  expect(pages.map(({ total }) => total)).toEqual([5, 5, 5, 5]);
  const ids = pages.flatMap(({ items }) => items.map(({ id }) => id));
  expect(new Set(ids).size).toBe(5);
});

describe('names of attachments', () => {
  /** Adds only the row, because searching never reads the file. */
  async function attach(
    itemType: 'task' | 'project' | 'area' | 'book' | 'note',
    itemId: string,
    name: string,
    more: object = {},
  ) {
    const { id: userId } = await app.prisma.user.findUniqueOrThrow({
      where: { email: 'owner@example.com' },
    });
    await app.prisma.attachment.create({
      data: {
        id: randomUUID(),
        userId,
        [`${itemType}Id`]: itemId,
        fileKey: randomUUID(),
        name,
        mimeType: 'application/pdf',
        sizeBytes: 1,
        ...more,
      },
    });
  }

  it.each(['task', 'project', 'area', 'book', 'note'] as const)(
    'find a %s',
    async (itemType) => {
      const named = ['project', 'area'].includes(itemType);
      const id = await add(
        `/${itemType}s`,
        named ? { name: 'Kitchen' } : { title: 'Kitchen' },
      );
      await attach(itemType, id, 'Boiler manual.pdf');
      await attach(itemType, id, 'Receipt.pdf');
      expect(await search('BOILER')).toMatchObject({
        items: [{ id, attachmentNames: ['Boiler manual.pdf'] }],
        total: 1,
        isFuzzy: false,
      });
    },
  );

  it('count together with the title and description', async () => {
    const id = await add('/notes', {
      title: 'Kitchen',
      description: 'Fitted in **May**',
    });
    await attach('note', id, 'Boiler.pdf');
    expect((await search('kitchen may boiler')).items).toMatchObject([
      { excerpt: 'Fitted in May', attachmentNames: ['Boiler.pdf'] },
    ]);
    // The description explains nothing here.
    expect((await search('kitchen boiler')).items).toMatchObject([
      { excerpt: null, attachmentNames: ['Boiler.pdf'] },
    ]);
    // Nor does either here.
    expect((await search('kitchen')).items).toMatchObject([
      { excerpt: null, attachmentNames: [] },
    ]);
    expect(await titles('kitchen boiler receipt')).toEqual([]);
  });

  it('ignore accents', async () => {
    const id = await add('/notes', { title: 'Kitchen' });
    await attach('note', id, 'Café menu.pdf');
    expect(await titles('café')).toEqual(['Kitchen']);
    expect(await titles('cafe menu.pdf')).toEqual(['Kitchen']);
  });

  it('come after titles, and need the right spelling', async () => {
    const id = await add('/notes', { title: 'Boiler' });
    await attach('note', await add('/notes', { title: 'New' }), 'Boiler.pdf');
    expect(await titles('boiler')).toEqual(['Boiler', 'New']);
    await app.send('patch', `/notes/${id}`, { title: 'Old' }).expect(200);
    expect(await titles('boilre')).toEqual([]);
  });

  it('leave out deleted ones', async () => {
    const id = await add('/notes', { title: 'Kitchen' });
    await attach('note', id, 'Boiler.pdf', { deletedAt: new Date() });
    expect(await titles('boiler')).toEqual([]);
  });
});
