import { randomUUID } from 'node:crypto';
import type { ReadStream } from 'node:fs';
import { PassThrough } from 'node:stream';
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

type Image = { id: string; width: number; height: number };
type Item = { itemType: string; itemId: string };

const app = useSignedInApp();
const { send } = app;

const picture = (width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: 'teal' } });
const jpeg = await picture().jpeg().toBuffer();

/** Does not compress well, so cutting it short loses some of the picture. */
const noise = () =>
  sharp({
    create: {
      width: 300,
      height: 200,
      channels: 3,
      background: 'teal',
      noise: { type: 'gaussian', mean: 128, sigma: 60 },
    },
  })
    .jpeg()
    .toBuffer();

let task: Item;
let userId: string;

beforeEach(async () => {
  storage.reset();
  task = await createItem('task');
  const owner = await app.prisma.user.findUniqueOrThrow({
    where: { email: 'owner@example.com' },
  });
  userId = owner.id;
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(storage.stop);

async function createItem(itemType: string): Promise<Item> {
  const input = ['project', 'area'].includes(itemType)
    ? { name: 'Kitchen' }
    : { title: 'Kitchen' };
  const { body } = await send('post', `/${itemType}s`, input).expect(201);
  return { itemType, itemId: (body as Image).id };
}

const query = ({ itemType, itemId }: Item) =>
  `?itemType=${itemType}&itemId=${itemId}`;

const upload = (
  file: Buffer = jpeg,
  { id = randomUUID() as string, item = task } = {},
) =>
  send('put', `/images/${id}${query(item)}`).attach('file', file, 'photo.jpg');

async function add(file?: Buffer, options?: { id?: string; item?: Item }) {
  const { body } = await upload(file, options).expect(200);
  return body as Image;
}

async function imagesOf({ itemType, itemId }: Item = task) {
  const { body } = await send('get', `/${itemType}s/${itemId}`).expect(200);
  return (body as { images: Image[] }).images;
}

async function linksOf(item = task) {
  const { body } = await send('get', `/images/links${query(item)}`).expect(200);
  return body as {
    expiresAt: string;
    items: { id: string; url: string; thumbnailUrl: string }[];
  };
}

async function download(url = '') {
  const response = await fetch(url);
  expect(response.status).toBe(200);
  return Buffer.from(await response.arrayBuffer());
}

/** Adds an image to the task without going through the API. */
const insert = (data: object = {}) =>
  app.prisma.image.create({
    data: {
      id: randomUUID(),
      userId,
      taskId: task.itemId,
      fileKey: randomUUID(),
      width: 1,
      height: 1,
      sizeBytes: 1,
      ...data,
    },
  });

async function expectNothingAdded() {
  expect(await imagesOf()).toEqual([]);
  expect(storage.files.size).toBe(0);
}

it.each([
  ['put', `/images/${UNKNOWN_ID}`],
  ['delete', `/images/${UNKNOWN_ID}`],
  ['get', '/images/links'],
] as const)('requires sign-in to %s %s', async (method, path) => {
  await app.sendSignedOut(method, path).expect(401);
});

describe.each(['task', 'project', 'area', 'book', 'note'])(
  'the images of a %s',
  (itemType) => {
    it('are part of it, oldest first, and can be seen with links', async () => {
      const item = await createItem(itemType);
      expect(await imagesOf(item)).toEqual([]);
      const first = await add(jpeg, { item });
      const second = await add(await picture(30, 50).png().toBuffer(), {
        item,
      });
      expect(first).toEqual({
        id: expect.any(String),
        width: 60,
        height: 40,
      });
      expect(await imagesOf(item)).toEqual([first, second]);
      const { body } = await send('get', `/${itemType}s`).expect(200);
      const listed = (body as { items: { id: string; images: Image[] }[] })
        .items;
      expect(listed.find(({ id }) => id === item.itemId)?.images).toEqual([
        first,
        second,
      ]);
      const links = await linksOf(item);
      expect(links.items.map(({ id }) => id)).toEqual([first.id, second.id]);
      const { format, width } = await sharp(
        await download(links.items[1]?.url),
      ).metadata();
      expect({ format, width }).toEqual({ format: 'webp', width: 30 });
    });
  },
);

it('labels both files with what is needed to add a lost row again', async () => {
  const { id } = await add();
  expect(storage.files.size).toBe(2);
  for (const { labels, contentType } of storage.files.values()) {
    expect(contentType).toBe('image/webp');
    expect(labels).toEqual({
      imageId: id,
      ...task,
      width: '60',
      height: '40',
    });
  }
});

it('signs links that last 10 minutes and are not kept by browsers', async () => {
  await add();
  const response = await send('get', `/images/links${query(task)}`);
  expect(response.headers['cache-control']).toBe('no-store');
  const { expiresAt, items } = await linksOf();
  const lifetime = new Date(expiresAt).getTime() - Date.now();
  expect(lifetime).toBeGreaterThan(9 * 60_000);
  expect(lifetime).toBeLessThanOrEqual(10 * 60_000);
  for (const url of [items[0]?.url, items[0]?.thumbnailUrl]) {
    const { searchParams } = new URL(url ?? '');
    const seconds = Number(searchParams.get('X-Goog-Expires'));
    expect(seconds).toBeGreaterThan(590);
    expect(seconds).toBeLessThanOrEqual(600);
  }
});

describe('the stored files', () => {
  async function stored() {
    const { items } = await linksOf();
    const [image, thumbnail] = await Promise.all([
      download(items[0]?.url),
      download(items[0]?.thumbnailUrl),
    ]);
    return { image, thumbnail };
  }
  const sizeOf = async (file: Buffer) => {
    const { width, height } = await sharp(file).metadata();
    return [width, height];
  };

  it('are made smaller, but keep their shape', async () => {
    const image = await add(await picture(5000, 2500).jpeg().toBuffer());
    expect(image).toMatchObject({ width: 2560, height: 1280 });
    const files = await stored();
    expect(await sizeOf(files.image)).toEqual([2560, 1280]);
    expect(await sizeOf(files.thumbnail)).toEqual([400, 200]);
  });

  it('are never made larger', async () => {
    await add();
    const files = await stored();
    expect(await sizeOf(files.image)).toEqual([60, 40]);
    expect(await sizeOf(files.thumbnail)).toEqual([60, 40]);
  });

  it('are turned the right way up, without location or other details', async () => {
    const photo = await picture()
      .withMetadata({ orientation: 6 })
      .withExifMerge({
        IFD0: { Copyright: 'Private person' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '51/1 30/1 0/1' },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    expect(await add(photo)).toMatchObject({ width: 40, height: 60 });
    const files = await stored();
    expect(await sizeOf(files.image)).toEqual([40, 60]);
    for (const file of Object.values(files)) {
      const { exif, xmp, iptc, icc, orientation } =
        await sharp(file).metadata();
      expect({ exif, xmp, iptc, icc, orientation }).toEqual({});
      expect(file.includes('Private person')).toBe(false);
    }
  });

  it('can be made from WebP', async () => {
    expect(await add(await picture().webp().toBuffer())).toMatchObject({
      width: 60,
    });
  });
});

/** Adds the part that makes a PNG animated, after its 33-byte start. */
function animatedPng(png: Buffer) {
  const part = Buffer.alloc(20);
  part.writeUInt32BE(8, 0);
  part.write('acTL', 4);
  part.writeUInt32BE(2, 8);
  return Buffer.concat([png.subarray(0, 33), part, png.subarray(33)]);
}

describe('refuses', () => {
  /** Its frames must differ, or it is saved as a still image. */
  const animatedWebp = async () =>
    sharp([jpeg, await noise()], { join: { animated: true } })
      .webp()
      .toBuffer();

  it.each([
    ['text', () => Buffer.from('Not an image'), /Only JPEG/],
    ['an empty file', () => Buffer.alloc(0), /Only JPEG/],
    ['a GIF', () => gif, /Only JPEG/],
    [
      'an SVG',
      () => Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
      /Only JPEG/,
    ],
    [
      'half a JPEG',
      async () => (await noise()).subarray(0, 20_000),
      /not be read/,
    ],
    ['an animated WebP', animatedWebp, /Animated/],
    [
      'an animated PNG',
      async () => animatedPng(await picture().png().toBuffer()),
      /Animated/,
    ],
    [
      'over 50 megapixels',
      () => picture(10_000, 5001).png().toBuffer(),
      /50 megapixels/,
    ],
    [
      'one that would take too much memory to open',
      () => picture(8000, 6000).png({ progressive: true }).toBuffer(),
      /too large to open/,
    ],
  ])('%s', async (_, getFile, message) => {
    const { body } = await upload(await getFile()).expect(400);
    expect((body as Error).message).toMatch(message);
    await expectNothingAdded();
    // The next one still works.
    await add();
  });

  it('a file over 8 MB', async () => {
    await upload(Buffer.alloc(8 * 1024 * 1024 + 1)).expect(413);
    await expectNothingAdded();
    await add();
  });

  it('a request without a file, or with more than one', async () => {
    const path = `/images/${randomUUID()}${query(task)}`;
    await send('put', path).expect(400);
    await send('put', path, { file: 'text' }).expect(400);
    await send('put', path)
      .attach('file', jpeg, 'a.jpg')
      .attach('file', jpeg, 'b.jpg')
      .expect(400);
    await expectNothingAdded();
  });

  it.each([
    ['put', `/images/nope?itemType=task&itemId=${UNKNOWN_ID}`],
    ['put', `/images/${UNKNOWN_ID}?itemType=user&itemId=${UNKNOWN_ID}`],
    ['put', `/images/${UNKNOWN_ID}?itemType=task&itemId=nope`],
    ['put', `/images/${UNKNOWN_ID}`],
    ['get', '/images/links?itemType=task'],
    ['delete', '/images/nope'],
  ] as const)('%s %s', async (method, path) => {
    await send(method, path).expect(400);
  });
});

describe("another user's", () => {
  it.each(['task', 'project', 'area', 'book', 'note'] as const)(
    '%s cannot be used, as if it were missing',
    async (itemType) => {
      const itemId = app.others[`${itemType}s`];
      for (const id of [itemId, UNKNOWN_ID]) {
        const item = { itemType, itemId: id };
        await upload(jpeg, { item }).expect(404);
        await send('get', `/images/links${query(item)}`).expect(404);
      }
      expect(await app.prisma.image.count()).toBe(0);
      expect(storage.files.size).toBe(0);
    },
  );

  it('image cannot be deleted, as if it were missing', async () => {
    const other = await app.prisma.user.findUniqueOrThrow({
      where: { email: 'other@example.com' },
    });
    const { id } = await insert({ userId: other.id, taskId: app.others.tasks });
    await send('delete', `/images/${id}`).expect(404);
    await send('delete', `/images/${UNKNOWN_ID}`).expect(404);
    expect(await app.prisma.image.findUnique({ where: { id } })).toMatchObject({
      deletedAt: null,
    });
    // Nor can its ID be used.
    await upload(jpeg, { id }).expect(409);
  });
});

describe('an ID that is already used', () => {
  it('returns the same image when an upload is tried again', async () => {
    const image = await add();
    const names = [...storage.files.keys()];
    expect(await add(jpeg, { id: image.id })).toEqual(image);
    expect(await imagesOf()).toEqual([image]);
    expect([...storage.files.keys()]).toEqual(names);
  });

  it('works for the last image that fits', async () => {
    for (let count = 0; count < 19; count++) await insert();
    const image = await add();
    expect(await add(jpeg, { id: image.id })).toEqual(image);
  });

  it('is refused on another item, or once deleted', async () => {
    const { id } = await add();
    const item = await createItem('note');
    await upload(jpeg, { id, item }).expect(409);
    await send('delete', `/images/${id}`).expect(204);
    await upload(jpeg, { id }).expect(409);
  });

  it('returns the saved image if both attempts ran at once', async () => {
    const id = randomUUID();
    let saved: Promise<object> | undefined;
    storage.before(() => (saved ??= insert({ id, width: 7 }).then()));
    expect(await add(jpeg, { id })).toEqual({ id, width: 7, height: 1 });
    expect(await imagesOf()).toHaveLength(1);
    // The later attempt removed only its own files.
    expect(storage.files.size).toBe(0);
  });
});

describe('the limit of 20 images', () => {
  it('leaves out deleted images', async () => {
    const { id } = await add();
    for (let count = 1; count < 20; count++) await insert();
    const { body } = await upload().expect(409);
    expect((body as Error).message).toMatch(/20 images/);
    await send('delete', `/images/${id}`).expect(204);
    await add();
  });

  it('holds when another image is added during an upload', async () => {
    for (let count = 0; count < 19; count++) await insert();
    let isFull = false;
    storage.before(async (action) => {
      if (action === 'save' && !isFull) {
        isFull = true;
        await insert();
      }
    });
    await upload().expect(409);
    expect(await imagesOf()).toHaveLength(20);
    expect(storage.files.size).toBe(0);
  });
});

it('adds one image at a time, and refuses others until then', async () => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const saving = new Promise<void>((resolve) =>
    storage.before(() => {
      resolve();
      return held;
    }),
  );
  const first = add();
  await saving;
  const { body } = await upload().expect(429);
  expect((body as Error).message).toMatch(/Try again/);
  release();
  await first;
  await add();
  expect(await imagesOf()).toHaveLength(2);
});

it('lets others be added after the connection is lost part-way', async () => {
  const unfinished = new PassThrough();
  unfinished.write(jpeg);
  const lost = send('put', `/images/${randomUUID()}${query(task)}`).attach(
    'file',
    // Any stream works, although the types only allow one from a file.
    unfinished as unknown as ReadStream,
    'photo.jpg',
  );
  // Once it has looked for the item, it is ahead of any upload that starts now.
  const lookUp = vi.spyOn(app.prisma, '$queryRaw');
  lost.end(() => undefined);
  await vi.waitFor(() => expect(lookUp).toHaveBeenCalled());
  await upload().expect(429);
  lost.abort();
  await vi.waitFor(() => add());
});

describe('when something fails', () => {
  it('removes the other file if one cannot be saved', async () => {
    storage.before(
      (action, name) => !(action === 'save' && name.includes('thumbnail')),
    );
    const id = randomUUID();
    await upload(jpeg, { id }).expect(500);
    await expectNothingAdded();
    storage.reset();
    await add(jpeg, { id });
  });

  it('removes the files if the row cannot be saved', async () => {
    vi.spyOn(app.prisma, '$transaction').mockRejectedValueOnce(
      new Error('Connection lost'),
    );
    await upload().expect(500);
    await expectNothingAdded();
  });

  it('keeps a file that was saved although its reply was lost', async () => {
    let isLost = false;
    storage.before((action, name) => {
      if (isLost || action !== 'save' || name.includes('thumbnail')) return;
      isLost = true;
      return 'lose reply';
    });
    const image = await add();
    expect(isLost).toBe(true);
    expect(await imagesOf()).toEqual([image]);
    expect(storage.files.size).toBe(2);
  });

  it('keeps the files if the row is still being saved', async () => {
    const transaction = app.prisma.$transaction.bind(app.prisma) as (
      run: (db: unknown) => Promise<unknown>,
    ) => Promise<unknown>;
    let finished: Promise<unknown> | undefined;
    vi.spyOn(app.prisma, '$transaction').mockImplementationOnce(
      ((run: (db: unknown) => Promise<unknown>) =>
        new Promise((_, reject) => {
          finished = transaction(async (db) => {
            await run(db);
            reject(new Error('Connection lost'));
            await new Promise((resolve) => setTimeout(resolve, 300));
          });
        })) as never,
    );
    const image = await add();
    await finished;
    expect(await imagesOf()).toEqual([image]);
    expect(storage.files.size).toBe(2);
  });

  it('keeps the files if the row was saved after all', async () => {
    const transaction = app.prisma.$transaction.bind(app.prisma) as (
      run: unknown,
    ) => Promise<unknown>;
    vi.spyOn(app.prisma, '$transaction').mockImplementationOnce((async (
      run: unknown,
    ) => {
      await transaction(run);
      throw new Error('Connection lost');
    }) as never);
    const image = await add();
    expect(await imagesOf()).toEqual([image]);
    expect(storage.files.size).toBe(2);
  });

  it('still reports the failure if the files cannot be removed', async () => {
    storage.before(
      (action, name) => action === 'save' && !name.includes('thumbnail'),
    );
    await upload().expect(500);
    expect(await imagesOf()).toEqual([]);
    expect(storage.files.size).toBe(1);
  });
});

describe('deleting', () => {
  const find = (id: string) =>
    app.prisma.image.findUniqueOrThrow({ where: { id } });
  const refuseRemoval = () => storage.before((action) => action !== 'remove');

  it('removes the image and its files, but keeps its row', async () => {
    const [first, second] = [await add(), await add()];
    const { items } = await linksOf();
    await send('delete', `/images/${first.id}`).expect(204);
    expect(await imagesOf()).toEqual([second]);
    expect((await linksOf()).items).toHaveLength(1);
    expect((await fetch(items[0]?.url ?? '')).status).toBe(404);
    expect(storage.files.size).toBe(2);
    expect(await find(first.id)).toMatchObject({
      deletedAt: expect.any(Date),
      filesDeletedAt: expect.any(Date),
    });
  });

  it('can be repeated, keeping the original time', async () => {
    const { id } = await add();
    await send('delete', `/images/${id}`).expect(204);
    const before = await find(id);
    await send('delete', `/images/${id}`).expect(204);
    expect(await find(id)).toEqual(before);
  });

  it.each([
    ['upload', async () => void (await add())],
    [
      'delete',
      async () => {
        const { id } = await insert();
        await send('delete', `/images/${id}`).expect(204);
      },
    ],
  ])('tries again to remove files at the next %s', async (_, next) => {
    const { id } = await add();
    const names = [...storage.files.keys()];
    refuseRemoval();
    await send('delete', `/images/${id}`).expect(204);
    expect(await imagesOf()).toEqual([]);
    expect(await find(id)).toMatchObject({ filesDeletedAt: null });
    storage.before(() => true);
    await next();
    expect(await find(id)).toMatchObject({ filesDeletedAt: expect.any(Date) });
    for (const name of names) expect(storage.files.has(name)).toBe(false);
  });

  it('does not hold up other uploads', async () => {
    await insert({ deletedAt: new Date() });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const removing = new Promise<void>((resolve) =>
      storage.before((action) => {
        if (action !== 'remove') return;
        resolve();
        return held;
      }),
    );
    const first = add();
    await removing;
    const second = add();
    await vi.waitFor(async () => expect(await imagesOf()).toHaveLength(2));
    release();
    await Promise.all([first, second]);
  });

  it('leaves files for next time after a slow upload', async () => {
    const { id } = await insert({ deletedAt: new Date() });
    const now = Date.now.bind(Date);
    let delay = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now() + delay);
    storage.before(() => {
      delay = 20_000;
    });
    await add();
    expect(await find(id)).toMatchObject({ filesDeletedAt: null });
    storage.before(() => true);
    await add();
    expect(await find(id)).toMatchObject({ filesDeletedAt: expect.any(Date) });
  });

  it('finishes if one of the files has already gone', async () => {
    const { id } = await add();
    storage.files.delete([...storage.files.keys()][0] ?? '');
    await send('delete', `/images/${id}`).expect(204);
    expect(await find(id)).toMatchObject({ filesDeletedAt: expect.any(Date) });
  });
});

it('is refused by the database unless it is on exactly one item', async () => {
  const { itemId: noteId } = await createItem('note');
  for (const data of [{ noteId }, { taskId: null }]) {
    await expect(insert(data)).rejects.toThrow('images_exactly_one_item');
  }
});

/** One transparent pixel, because sharp may only open the formats we accept. */
const gif = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64',
);
