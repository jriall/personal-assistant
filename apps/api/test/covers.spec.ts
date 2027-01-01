import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { startFakeStorage } from './fake-storage.js';

const storage = await startFakeStorage();
process.env.IMAGES_ENDPOINT = storage.address;
// Imported afterwards, because the settings are read when it loads.
const { UNKNOWN_ID, useSignedInApp } = await import('./signed-in-app.js');

type Cover = { id: string; width: number; height: number; position: number };
type Item = { itemType: string; itemId: string };

const app = useSignedInApp();
const { send } = app;

// What covers share with images is tested in `images.spec.ts`, such as which
// files are refused.

const picture = (width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: 'teal' } })
    .jpeg()
    .toBuffer();
const jpeg = await picture();

let note: Item;

beforeEach(async () => {
  storage.reset();
  note = await createItem('note');
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(storage.stop);

async function createItem(itemType: string): Promise<Item> {
  const isTitled = itemType === 'note' || itemType === 'book';
  const input = isTitled ? { title: 'Trip' } : { name: 'Trip' };
  const { body } = await send('post', `/${itemType}s`, input).expect(201);
  expect(body).toMatchObject({ cover: null });
  return { itemType, itemId: (body as Cover).id };
}

const upload = (
  file: Buffer = jpeg,
  { id = randomUUID() as string, item = note } = {},
) =>
  send(
    'put',
    `/covers/${id}?itemType=${item.itemType}&itemId=${item.itemId}`,
  ).attach('file', file, 'photo.jpg');

async function add(file?: Buffer, options?: { id?: string; item?: Item }) {
  const { body } = await upload(file, options).expect(200);
  return body as Cover;
}

async function coverOf({ itemType, itemId } = note) {
  const { body } = await send('get', `/${itemType}s/${itemId}`).expect(200);
  return (body as { cover: Cover | null }).cover;
}

async function linkTo(id: string) {
  const response = await send('get', `/covers/${id}/link`).expect(200);
  expect(response.headers['cache-control']).toBe('no-store');
  return response.body as {
    expiresAt: string;
    url: string;
    thumbnailUrl: string;
  };
}

const findRow = (id: string) =>
  app.prisma.cover.findUniqueOrThrow({ where: { id } });

it.each([
  ['put', `/covers/${UNKNOWN_ID}`],
  ['patch', `/covers/${UNKNOWN_ID}`],
  ['delete', `/covers/${UNKNOWN_ID}`],
  ['get', `/covers/${UNKNOWN_ID}/link`],
  ['get', `/covers/links?ids=${UNKNOWN_ID}`],
] as const)('requires sign-in to %s %s', async (method, path) => {
  await app.sendSignedOut(method, path).expect(401);
});

describe.each(['project', 'area', 'book', 'note'])(
  'the cover of a %s',
  (itemType) => {
    it('is part of it, wherever it is returned', async () => {
      const item = await createItem(itemType);
      const cover = await add(jpeg, { item });
      expect(cover).toEqual({
        id: expect.any(String),
        width: 60,
        height: 40,
        position: 50,
      });
      const path = `/${itemType}s/${item.itemId}`;
      const { body } = await send('get', `/${itemType}s`).expect(200);
      const listed = (body as { items: { id: string }[] }).items;
      expect(listed.find(({ id }) => id === item.itemId)).toMatchObject({
        cover,
        images: [],
      });
      const changes = [
        await send('get', path).expect(200),
        await send('patch', path, { description: 'A' }).expect(200),
        await send('post', `${path}/archive`).expect(200),
        await send('post', `${path}/archive`).expect(200),
        await send('post', `${path}/restore`).expect(200),
        await send('post', `${path}/restore`).expect(200),
      ];
      for (const response of changes) {
        expect(response.body).toMatchObject({ cover });
        expect(response.body).not.toHaveProperty('covers');
      }
    });

    it('can be replaced and removed', async () => {
      const item = await createItem(itemType);
      await add(jpeg, { item });
      const second = await add(await picture(30, 50), { item });
      expect(await coverOf(item)).toEqual(second);
      await send('delete', `/covers/${second.id}`).expect(204);
      expect(await coverOf(item)).toBeNull();
    });
  },
);

async function sizeOf(address: string) {
  const response = await fetch(address);
  const { width, height } = await sharp(
    Buffer.from(await response.arrayBuffer()),
  ).metadata();
  return { width, height };
}

it('keeps a copy that is large enough for a phone', async () => {
  const { id } = await add(await picture(5000, 2500));
  const { url, thumbnailUrl, expiresAt } = await linkTo(id);
  expect(await sizeOf(url)).toEqual({ width: 2560, height: 1280 });
  expect(await sizeOf(thumbnailUrl)).toEqual({ width: 1280, height: 640 });
  const lifetime = new Date(expiresAt).getTime() - Date.now();
  expect(lifetime).toBeGreaterThan(9 * 60_000);
  expect(lifetime).toBeLessThanOrEqual(10 * 60_000);
});

it('keeps a smaller copy for a book, which is never as wide as the phone', async () => {
  const item = await createItem('book');
  const { id } = await add(await picture(1000, 1500), { item });
  const { url, thumbnailUrl } = await linkTo(id);
  expect(await sizeOf(url)).toEqual({ width: 1000, height: 1500 });
  expect(await sizeOf(thumbnailUrl)).toEqual({ width: 480, height: 720 });
});

describe('links to several', () => {
  const linkToAll = (ids: string[]) =>
    send('get', `/covers/links?${ids.map((id) => `ids=${id}`).join('&')}`);

  it('has the smaller copy of each, and when they expire', async () => {
    const book = await createItem('book');
    const covers = [
      await add(),
      await add(await picture(1000, 1500), { item: book }),
    ];
    const response = await linkToAll(covers.map(({ id }) => id)).expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    const { items, expiresAt } = response.body as {
      items: { id: string; thumbnailUrl: string }[];
      expiresAt: string;
    };
    expect(items).toHaveLength(2);
    for (const { id, width } of covers) {
      const link = items.find((item) => item.id === id);
      expect(Object.keys(link ?? {})).toEqual(['id', 'thumbnailUrl']);
      expect(await sizeOf(link?.thumbnailUrl ?? '')).toMatchObject({
        width: width === 1000 ? 480 : width,
      });
    }
    const lifetime = new Date(expiresAt).getTime() - Date.now();
    expect(lifetime).toBeGreaterThan(9 * 60_000);
    expect(lifetime).toBeLessThanOrEqual(10 * 60_000);
  });

  it('leaves out any that were replaced, or are not there', async () => {
    const first = await add();
    const second = await add();
    const { body } = await linkToAll([first.id, second.id, UNKNOWN_ID]).expect(
      200,
    );
    expect((body as { items: Cover[] }).items).toEqual([
      { id: second.id, thumbnailUrl: expect.any(String) },
    ]);
  });

  it.each([
    ['none', []],
    ['something that is not an ID', ['links']],
    ['over 100', Array.from({ length: 101 }, () => randomUUID())],
  ])('refuses %s', async (_case, ids) => {
    await linkToAll(ids).expect(400);
  });
});

it('labels both files with what is needed to add a lost row again', async () => {
  const { id } = await add();
  expect([...storage.files.values()].map(({ labels }) => labels)).toEqual(
    Array(2).fill({ coverId: id, ...note, width: '60', height: '40' }),
  );
});

describe('replacing', () => {
  it('removes the old files, but keeps the old row', async () => {
    const first = await add();
    const second = await add();
    expect(storage.files.size).toBe(2);
    expect(await findRow(first.id)).toMatchObject({
      deletedAt: expect.any(Date),
      filesDeletedAt: expect.any(Date),
    });
    expect(await coverOf()).toEqual(second);
    await send('get', `/covers/${first.id}/link`).expect(404);
  });

  it('starts in the middle again', async () => {
    const { id } = await add();
    await send('patch', `/covers/${id}`, { position: 10 }).expect(200);
    expect(await add()).toMatchObject({ position: 50 });
  });

  it('leaves the old one if the new one cannot be used or saved', async () => {
    const cover = await add();
    await upload(Buffer.from('Not an image')).expect(400);
    storage.before((action) => action !== 'save');
    await upload().expect(500);
    expect(await coverOf()).toEqual(cover);
    expect(storage.files.size).toBe(2);
  });

  it('leaves the old one if the new row cannot be saved', async () => {
    const cover = await add();
    // After the old one is marked as deleted, which must be undone.
    vi.spyOn(app.prisma, '$transaction').mockImplementationOnce((async (
      run: (db: unknown) => Promise<unknown>,
    ) => {
      vi.mocked(app.prisma.$transaction).mockRestore();
      return app.prisma.$transaction(async (db) => {
        await run(db);
        throw new Error('Connection lost');
      });
    }) as never);
    await upload().expect(500);
    expect(await coverOf()).toEqual(cover);
    expect(storage.files.size).toBe(2);
  });

  it('only affects that item', async () => {
    const other = await createItem('note');
    const cover = await add(jpeg, { item: other });
    await add();
    await add();
    expect(await coverOf(other)).toEqual(cover);
  });
});

describe('an ID that is already used', () => {
  it('returns the same cover, as it is now', async () => {
    const { id } = await add();
    await send('patch', `/covers/${id}`, { position: 10 }).expect(200);
    expect(await add(jpeg, { id })).toMatchObject({ id, position: 10 });
    expect(await app.prisma.cover.count()).toBe(1);
  });

  it('cannot bring back a cover that was replaced or removed', async () => {
    const first = await add();
    const second = await add();
    await upload(jpeg, { id: first.id }).expect(409);
    expect(await coverOf()).toEqual(second);
    await send('delete', `/covers/${second.id}`).expect(204);
    await upload(jpeg, { id: second.id }).expect(409);
    expect(await coverOf()).toBeNull();
  });

  it('is refused on another item', async () => {
    const { id } = await add();
    const item = await createItem('area');
    await upload(jpeg, { id, item }).expect(409);
  });
});

it('is not one of the 20 images', async () => {
  await app.prisma.image.createMany({
    data: Array.from({ length: 20 }, () => ({
      id: randomUUID(),
      userId: app.ownerId,
      noteId: note.itemId,
      fileKey: randomUUID(),
      width: 1,
      height: 1,
      sizeBytes: 1,
    })),
  });
  const cover = await add();
  const { body } = await send('get', `/notes/${note.itemId}`).expect(200);
  const { images } = body as { images: { id: string }[] };
  expect(images).toHaveLength(20);
  expect(images.map(({ id }) => id)).not.toContain(cover.id);
});

it('takes turns with images', async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const saving = new Promise<void>((resolve) =>
    storage.before(() => {
      resolve();
      return held;
    }),
  );
  const cover = add();
  await saving;
  await send(
    'put',
    `/images/${randomUUID()}?itemType=note&itemId=${note.itemId}`,
  )
    .attach('file', jpeg, 'photo.jpg')
    .expect(429);
  release();
  await cover;
});

describe('moving', () => {
  it.each([0, 37, 100])('saves %i', async (position) => {
    const cover = await add();
    const { body } = await send('patch', `/covers/${cover.id}`, {
      position,
    }).expect(200);
    expect(body).toEqual({ ...cover, position });
    expect(await coverOf()).toEqual({ ...cover, position });
  });

  it.each([-1, 101, 1.5, '50', null, undefined])(
    'refuses %s',
    async (position) => {
      const { id } = await add();
      await send('patch', `/covers/${id}`, { position }).expect(400);
      expect(await coverOf()).toMatchObject({ position: 50 });
    },
  );

  it('is refused once the cover was replaced', async () => {
    const { id } = await add();
    await add();
    await send('patch', `/covers/${id}`, { position: 10 }).expect(404);
    expect(await coverOf()).toMatchObject({ position: 50 });
  });
});

describe('removing', () => {
  it('can be repeated, keeping the original time', async () => {
    const { id } = await add();
    await send('delete', `/covers/${id}`).expect(204);
    const before = await findRow(id);
    await send('delete', `/covers/${id}`).expect(204);
    expect(await findRow(id)).toEqual(before);
    expect(storage.files.size).toBe(0);
  });

  it('tries again later if the files cannot be removed', async () => {
    const { id } = await add();
    storage.before((action) => action !== 'remove');
    await send('delete', `/covers/${id}`).expect(204);
    expect(await coverOf()).toBeNull();
    expect(await findRow(id)).toMatchObject({ filesDeletedAt: null });
    storage.before(() => true);
    await add();
    expect(storage.files.size).toBe(2);
    expect(await findRow(id)).toMatchObject({
      filesDeletedAt: expect.any(Date),
    });
  });
});

describe('refuses', () => {
  it.each(['task', 'user'])('a %s', async (itemType) => {
    await upload(jpeg, { item: { itemType, itemId: UNKNOWN_ID } }).expect(400);
  });

  it('a file over 8 MB', async () => {
    const { body } = await upload(Buffer.alloc(8 * 1024 * 1024 + 1)).expect(
      413,
    );
    expect((body as Error).message).toBe('Covers can be up to 8 MB');
  });
});

describe("another user's", () => {
  it.each(['project', 'area', 'book', 'note'] as const)(
    '%s cannot be used, as if it were missing',
    async (itemType) => {
      for (const itemId of [app.others[`${itemType}s`], UNKNOWN_ID]) {
        await upload(jpeg, { item: { itemType, itemId } }).expect(404);
      }
      expect(await app.prisma.cover.count()).toBe(0);
      expect(storage.files.size).toBe(0);
    },
  );

  it('cover cannot be seen or changed, as if it were missing', async () => {
    const other = await app.prisma.user.findUniqueOrThrow({
      where: { email: 'other@example.com' },
    });
    const { id } = await app.prisma.cover.create({
      data: {
        id: randomUUID(),
        userId: other.id,
        noteId: app.others.notes,
        fileKey: randomUUID(),
        width: 1,
        height: 1,
        sizeBytes: 1,
      },
    });
    for (const path of [`/covers/${id}`, `/covers/${UNKNOWN_ID}`]) {
      await send('get', `${path}/link`).expect(404);
      await send('patch', path, { position: 1 }).expect(404);
      await send('delete', path).expect(404);
    }
    const { body } = await send('get', `/covers/links?ids=${id}`).expect(200);
    expect(body).toMatchObject({ items: [] });
    expect(await findRow(id)).toMatchObject({ position: 50, deletedAt: null });
    // Nor can its ID be used.
    await upload(jpeg, { id }).expect(409);
  });
});

it('never leaves an item with two, even if the API tried to', async () => {
  const { id } = await add();
  const row = await findRow(id);
  await expect(
    app.prisma.cover.create({
      data: { ...row, id: randomUUID(), fileKey: randomUUID() },
    }),
  ).rejects.toThrow();
});

it('lets the last of two that are added at once win', async () => {
  // Two copies of the API can be running, so the queue is not enough.
  let second: Cover | undefined;
  let isFirst = true;
  storage.before(async (action) => {
    if (action !== 'save' || !isFirst) return;
    isFirst = false;
    second = await app.prisma.cover.create({
      data: {
        id: randomUUID(),
        userId: app.ownerId,
        noteId: note.itemId,
        fileKey: randomUUID(),
        width: 1,
        height: 1,
        sizeBytes: 1,
      },
    });
  });
  const cover = await add();
  expect(await coverOf()).toEqual(cover);
  expect((await findRow(second?.id ?? '')).deletedAt).not.toBeNull();
});
