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

type Attachment = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
};
type Item = { itemType: string; itemId: string };

const app = useSignedInApp();
const { send } = app;

const SIZE_MAX = 20 * 1024 * 1024;
const pdf = Buffer.from('%PDF-1.7 not much of one');

let task: Item;

beforeEach(async () => {
  storage.reset();
  task = await createItem('task');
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
  return { itemType, itemId: (body as Attachment).id };
}

const query = ({ itemType, itemId }: Item) =>
  `?itemType=${itemType}&itemId=${itemId}`;

const upload = (
  file: Buffer = pdf,
  { id = randomUUID() as string, item = task, name = 'manual.pdf' } = {},
) =>
  send('put', `/attachments/${id}${query(item)}`)
    .field('name', name)
    .attach('file', file, 'ignored.txt');

async function add(
  file?: Buffer,
  options?: { id?: string; item?: Item; name?: string },
) {
  const { body } = await upload(file, options).expect(200);
  return body as Attachment;
}

async function attachmentsOf({ itemType, itemId }: Item = task) {
  const { body } = await send('get', `/${itemType}s/${itemId}`).expect(200);
  return (body as { attachments: Attachment[] }).attachments;
}

async function linkTo(id: string) {
  const { body } = await send('get', `/attachments/${id}/link`).expect(200);
  return body as { expiresAt: string; url: string };
}

/** Adds an attachment to the task without going through the API. */
const insert = (data: object = {}) =>
  app.prisma.attachment.create({
    data: {
      id: randomUUID(),
      userId: app.ownerId,
      taskId: task.itemId,
      fileKey: randomUUID(),
      name: 'old.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1,
      ...data,
    },
  });

async function expectNothingAdded() {
  expect(await attachmentsOf()).toEqual([]);
  expect(storage.files.size).toBe(0);
}

it.each([
  ['put', `/attachments/${UNKNOWN_ID}`],
  ['delete', `/attachments/${UNKNOWN_ID}`],
  ['get', `/attachments/${UNKNOWN_ID}/link`],
  ['get', `/attachments/${UNKNOWN_ID}/open`],
] as const)('requires sign-in to %s %s', async (method, path) => {
  await app.sendSignedOut(method, path).expect(401);
});

describe.each(['task', 'project', 'area', 'book', 'note'])(
  'the attachments of a %s',
  (itemType) => {
    it('are part of it, oldest first', async () => {
      const item = await createItem(itemType);
      expect(await attachmentsOf(item)).toEqual([]);
      const first = await add(pdf, { item });
      const second = await add(pdf, { item, name: 'warranty.pdf' });
      expect(first).toEqual({
        id: expect.any(String),
        name: 'manual.pdf',
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
      });
      expect(await attachmentsOf(item)).toEqual([first, second]);
      const { body } = await send('get', `/${itemType}s`).expect(200);
      const { items } = body as {
        items: { id: string; attachments: Attachment[] }[];
      };
      expect(items.find(({ id }) => id === item.itemId)?.attachments).toEqual([
        first,
        second,
      ]);
    });
  },
);

describe('opening', () => {
  it('gives the file unchanged, to be shown under its name', async () => {
    const { id } = await add(pdf, { name: "Zoë's (new) *manual*.pdf" });
    const { url } = await linkTo(id);
    expect(url).not.toMatch(/manual|inline/);
    const response = await fetch(url);
    expect(Buffer.from(await response.arrayBuffer())).toEqual(pdf);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toBe(
      "inline; filename*=UTF-8''Zo%C3%AB%27s%20%28new%29%20%2Amanual%2A.pdf",
    );
  });

  it('sends a browser to a new link, which it does not keep', async () => {
    const { id } = await add();
    const response = await send('get', `/attachments/${id}/open`).expect(302);
    expect(response.headers['cache-control']).toBe('no-store');
    const { status } = await fetch(response.headers.location ?? '');
    expect(status).toBe(200);
  });

  it('uses links that last 10 minutes and are not kept', async () => {
    const { id } = await add();
    const response = await send('get', `/attachments/${id}/link`);
    expect(response.headers['cache-control']).toBe('no-store');
    const { expiresAt, url } = await linkTo(id);
    const lifetime = new Date(expiresAt).getTime() - Date.now();
    expect(lifetime).toBeGreaterThan(9 * 60_000);
    expect(lifetime).toBeLessThanOrEqual(10 * 60_000);
    const seconds = Number(new URL(url).searchParams.get('X-Goog-Expires'));
    expect(seconds).toBeGreaterThan(590);
    expect(seconds).toBeLessThanOrEqual(600);
  });
});

it('labels the file with what is needed to add a lost row again', async () => {
  const { id } = await add(pdf, { name: 'Zoë 😀.pdf' });
  const [file, ...others] = storage.files.values();
  expect(others).toEqual([]);
  expect(file?.labels).toEqual({
    attachmentId: id,
    ...task,
    name: 'Zoë 😀.pdf',
  });
});

describe('the name', () => {
  it.each([
    ['is trimmed', '  manual.pdf ', 'manual.pdf'],
    ['gets the ending of its type', 'manual.exe', 'manual.exe.pdf'],
    ['has accents in one form', 'Zoe\u0308.pdf', 'Zo\u00eb.pdf'],
    ['can be long', '😀'.repeat(125) + '.pdf', '😀'.repeat(125) + '.pdf'],
  ])('%s', async (_, name, expected) => {
    expect((await add(pdf, { name })).name).toBe(expected);
  });

  it.each([
    ['blank', '  '],
    ['too long', 'a'.repeat(256)],
    ['in a folder', '../manual.pdf'],
    ['in a folder on Windows', 'C:\\manual.pdf'],
    ['on two lines', 'manual\n.pdf'],
  ])('is refused if it is %s', async (_, name) => {
    await upload(pdf, { name }).expect(400);
    await expectNothingAdded();
  });
});

describe('refuses', () => {
  it.each([
    ['a web page', '<!doctype html><script>alert(1)</script>'],
    ['an empty file', ''],
  ])('%s, whatever it is called', async (_, content) => {
    const { body } = await upload(Buffer.from(content)).expect(400);
    expect((body as Error).message).toMatch(/Only PDFs/);
    await expectNothingAdded();
    // The next one still works.
    await add();
  });

  it('a file over 20 MB, but not one of exactly that', async () => {
    const file = Buffer.alloc(SIZE_MAX + 1);
    pdf.copy(file);
    await upload(file).expect(413);
    await expectNothingAdded();
    const largest = await add(file.subarray(0, SIZE_MAX));
    expect(largest.sizeBytes).toBe(SIZE_MAX);
    const [stored] = storage.files.values();
    expect(stored?.content.length).toBe(SIZE_MAX);
  });

  it('a form without one name and one file', async () => {
    const path = `/attachments/${randomUUID()}${query(task)}`;
    await send('put', path).expect(400);
    await send('put', path).field('name', 'a.pdf').expect(400);
    await send('put', path).attach('file', pdf, 'a.pdf').expect(400);
    await upload().attach('file', pdf, 'b.pdf').expect(400);
    await upload().field('other', 'text').expect(400);
    await expectNothingAdded();
  });

  it.each([
    ['put', `/attachments/nope?itemType=task&itemId=${UNKNOWN_ID}`],
    ['put', `/attachments/${UNKNOWN_ID}?itemType=user&itemId=${UNKNOWN_ID}`],
    ['put', `/attachments/${UNKNOWN_ID}`],
    ['get', '/attachments/nope/link'],
    ['get', '/attachments/nope/open'],
    ['delete', '/attachments/nope'],
  ] as const)('%s %s', async (method, path) => {
    await send(method, path).expect(400);
  });
});

/** Neither can be opened or deleted, as if it did not exist. */
async function expectHidden(id: string) {
  await send('get', `/attachments/${id}/link`).expect(404);
  await send('get', `/attachments/${id}/open`).expect(404);
  await send('delete', `/attachments/${id}`).expect(404);
}

describe("another user's", () => {
  it.each(['task', 'project', 'area', 'book', 'note'] as const)(
    '%s cannot be used, as if it were missing',
    async (itemType) => {
      for (const itemId of [app.others[`${itemType}s`], UNKNOWN_ID]) {
        await upload(pdf, { item: { itemType, itemId } }).expect(404);
      }
      expect(await app.prisma.attachment.count()).toBe(0);
      expect(storage.files.size).toBe(0);
    },
  );

  it('attachment cannot be used, as if it were missing', async () => {
    const other = await app.prisma.user.findUniqueOrThrow({
      where: { email: 'other@example.com' },
    });
    const { id } = await insert({ userId: other.id, taskId: app.others.tasks });
    await expectHidden(id);
    await expectHidden(UNKNOWN_ID);
    expect(
      await app.prisma.attachment.findUnique({ where: { id } }),
    ).toMatchObject({ deletedAt: null });
    // Nor can its ID be used.
    await upload(pdf, { id }).expect(409);
  });
});

describe('an ID that is already used', () => {
  it('returns the same attachment when an upload is tried again', async () => {
    const attachment = await add();
    const names = [...storage.files.keys()];
    const { id } = attachment;
    expect(await add(pdf, { id, name: 'b.pdf' })).toEqual(attachment);
    expect(await attachmentsOf()).toEqual([attachment]);
    expect([...storage.files.keys()]).toEqual(names);
  });

  it('is refused on another item, or once deleted', async () => {
    const { id } = await add();
    const item = await createItem('note');
    await upload(pdf, { id, item }).expect(409);
    await send('delete', `/attachments/${id}`).expect(204);
    await upload(pdf, { id }).expect(409);
  });

  it('returns the saved attachment if both attempts ran at once', async () => {
    const id = randomUUID();
    let saved: Promise<object> | undefined;
    storage.before(() => (saved ??= insert({ id }).then()));
    expect(await add(pdf, { id })).toMatchObject({ id, name: 'old.pdf' });
    expect(await attachmentsOf()).toHaveLength(1);
    // The later attempt removed only its own file.
    expect(storage.files.size).toBe(0);
  });
});

describe('the limit of 20 attachments', () => {
  it('counts neither deleted ones nor images', async () => {
    const { id } = await add();
    for (let count = 1; count < 20; count++) await insert();
    const { body } = await upload().expect(409);
    expect((body as Error).message).toMatch(/20 attachments/);
    const image = await sharp({
      create: { width: 6, height: 4, channels: 3, background: 'red' },
    })
      .png()
      .toBuffer();
    await send('put', `/images/${randomUUID()}${query(task)}`)
      .attach('file', image, 'a.png')
      .expect(200);
    await send('delete', `/attachments/${id}`).expect(204);
    await add();
  });

  it('holds when another is added during an upload', async () => {
    for (let count = 0; count < 19; count++) await insert();
    let isFull = false;
    storage.before(async (action) => {
      if (action === 'save' && !isFull) {
        isFull = true;
        await insert();
      }
    });
    await upload().expect(409);
    expect(await attachmentsOf()).toHaveLength(20);
    expect(storage.files.size).toBe(0);
  });
});

it('takes turns with images, which are held in memory too', async () => {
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
  for (const path of ['attachments', 'images']) {
    const { body } = await send('put', `/${path}/${randomUUID()}${query(task)}`)
      .attach('file', pdf, 'a.pdf')
      .expect(429);
    expect((body as Error).message).toMatch(/Try again/);
  }
  release();
  await first;
  await add();
});

it('lets others be added after the connection is lost part-way', async () => {
  const unfinished = new PassThrough();
  unfinished.write(pdf);
  const lost = send('put', `/attachments/${randomUUID()}${query(task)}`)
    .field('name', 'manual.pdf')
    // Any stream works, although the types only allow one from a file.
    .attach('file', unfinished as unknown as ReadStream, 'manual.pdf');
  // Once it has looked for the item, it is ahead of any upload that starts now.
  const lookUp = vi.spyOn(app.prisma, '$queryRaw');
  lost.end(() => undefined);
  await vi.waitFor(() => expect(lookUp).toHaveBeenCalled());
  await upload().expect(429);
  lost.abort();
  await vi.waitFor(() => add());
});

describe('when something fails', () => {
  it('adds nothing if the file cannot be saved, until tried again', async () => {
    storage.before((action) => action !== 'save');
    const id = randomUUID();
    await upload(pdf, { id }).expect(500);
    await expectNothingAdded();
    storage.reset();
    await add(pdf, { id });
  });

  it('removes the file if the row cannot be saved', async () => {
    vi.spyOn(app.prisma, '$transaction').mockRejectedValueOnce(
      new Error('Connection lost'),
    );
    await upload().expect(500);
    await expectNothingAdded();
  });

  it('keeps a file that was saved although its reply was lost', async () => {
    let isLost = false;
    storage.before((action) => {
      if (isLost || action !== 'save') return;
      isLost = true;
      return 'lose reply';
    });
    const attachment = await add();
    expect(isLost).toBe(true);
    expect(await attachmentsOf()).toEqual([attachment]);
    expect(storage.files.size).toBe(1);
  });

  it('keeps the file if the row was saved after all', async () => {
    const transaction = app.prisma.$transaction.bind(app.prisma) as (
      run: unknown,
    ) => Promise<unknown>;
    vi.spyOn(app.prisma, '$transaction').mockImplementationOnce((async (
      run: unknown,
    ) => {
      await transaction(run);
      throw new Error('Connection lost');
    }) as never);
    const attachment = await add();
    expect(await attachmentsOf()).toEqual([attachment]);
    expect(storage.files.size).toBe(1);
  });

  it('still reports the failure if the file cannot be removed', async () => {
    vi.spyOn(app.prisma, '$transaction').mockRejectedValueOnce(
      new Error('Connection lost'),
    );
    storage.before((action) => action !== 'remove');
    await upload().expect(500);
    expect(await attachmentsOf()).toEqual([]);
    expect(storage.files.size).toBe(1);
  });
});

describe('deleting', () => {
  const find = (id: string) =>
    app.prisma.attachment.findUniqueOrThrow({ where: { id } });

  it('removes the attachment and its file, but keeps its row', async () => {
    const [first, second] = [await add(), await add()];
    const { url } = await linkTo(first.id);
    await send('delete', `/attachments/${first.id}`).expect(204);
    expect(await attachmentsOf()).toEqual([second]);
    await send('get', `/attachments/${first.id}/link`).expect(404);
    expect((await fetch(url)).status).toBe(404);
    expect(storage.files.size).toBe(1);
    expect(await find(first.id)).toMatchObject({
      deletedAt: expect.any(Date),
      fileDeletedAt: expect.any(Date),
    });
  });

  it('can be repeated, keeping the original time', async () => {
    const { id } = await add();
    await send('delete', `/attachments/${id}`).expect(204);
    const before = await find(id);
    await send('delete', `/attachments/${id}`).expect(204);
    expect(await find(id)).toEqual(before);
  });

  it.each([
    ['upload', async () => void (await add())],
    [
      'delete',
      async () => {
        const { id } = await insert();
        await send('delete', `/attachments/${id}`).expect(204);
      },
    ],
  ])('tries again to remove the file at the next %s', async (_, next) => {
    const { id } = await add();
    const [name = ''] = storage.files.keys();
    storage.before((action) => action !== 'remove');
    await send('delete', `/attachments/${id}`).expect(204);
    expect(await attachmentsOf()).toEqual([]);
    expect(await find(id)).toMatchObject({ fileDeletedAt: null });
    storage.before(() => true);
    await next();
    expect(await find(id)).toMatchObject({ fileDeletedAt: expect.any(Date) });
    expect(storage.files.has(name)).toBe(false);
  });

  it('leaves files for next time after a slow upload', async () => {
    const { id } = await insert({ deletedAt: new Date() });
    const now = Date.now.bind(Date);
    let delay = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => now() + delay);
    storage.before(() => {
      delay = 45_000;
    });
    await add();
    expect(await find(id)).toMatchObject({ fileDeletedAt: null });
  });
});

it('is refused by the database unless it is on exactly one item', async () => {
  const { itemId: noteId } = await createItem('note');
  for (const data of [{ noteId }, { taskId: null }]) {
    await expect(insert(data)).rejects.toThrow('attachments_exactly_one_item');
  }
});
