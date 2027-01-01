import { beforeEach, describe, expect, it } from 'vitest';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

type Note = {
  id: string;
  title: string;
  projectId: string | null;
  areaId: string | null;
  updatedAt: string;
};

const app = useSignedInApp();
const { send } = app;

async function add(path: string, input: object) {
  const { body } = await send('post', path, input).expect(201);
  return body as Note;
}

const create = (input: object = {}) =>
  add('/notes', { title: 'Paint colours', ...input });
const createArea = async (name = 'Home') => (await add('/areas', { name })).id;
const createProject = async (input: object = {}) =>
  (await add('/projects', { name: 'Kitchen', ...input })).id;

const archive = (path: string) => send('post', `${path}/archive`).expect(200);

async function update(id: string, input: object) {
  const { body } = await send('patch', `/notes/${id}`, input).expect(200);
  return body as Note;
}

async function getNote(id: string) {
  const { body } = await send('get', `/notes/${id}`).expect(200);
  return body as Note;
}

async function list(query = '') {
  const { body } = await send('get', `/notes${query}`).expect(200);
  return (body as { items: Note[] }).items;
}

const titles = async (query?: string) =>
  (await list(query)).map(({ title }) => title);

/** Expects a validation error for one field, and an unchanged note. */
async function expectRejected(note: Note, input: object, field: string) {
  const { body } = await send('patch', `/notes/${note.id}`, input).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
  expect(await getNote(note.id)).toEqual(note);
}

async function expectNotCreated(input: object, field: string) {
  const { body } = await send('post', '/notes', input).expect(400);
  expect(body).toMatchObject({ fields: [{ field }] });
  expect(await list()).toEqual([]);
}

it('requires sign-in', () => app.sendSignedOut('get', '/notes').expect(401));

it('creates a note', async () => {
  const note = await create({ title: '  Paint ', description: '# Blue' });
  expect(note).toEqual({
    id: expect.any(String),
    title: 'Paint',
    description: '# Blue',
    projectId: null,
    areaId: null,
    cover: null,
    images: [],
    attachments: [],
    archivedAt: null,
    createdAt: expect.any(String),
    updatedAt: expect.any(String),
  });
  expect(await list()).toEqual([note]);
  expect(await getNote(note.id)).toEqual(note);
});

it('saves the longest description, whatever characters it has', async () => {
  // These take the most space in a request.
  const description = '😀'.repeat(100_000);
  const { id } = await create({ description });
  expect(await getNote(id)).toMatchObject({ description });
});

it.each([
  ['a missing title', {}, 'title'],
  ['a blank title', { title: '   ' }, 'title'],
  ['an overlong title', { title: 'a'.repeat(501) }, 'title'],
  [
    'an overlong description',
    { title: 'a', description: 'a'.repeat(100_001) },
    'description',
  ],
  ['an unknown field', { title: 'a', userId: UNKNOWN_ID }, 'userId'],
])('rejects creating with %s', (_, input, field) =>
  expectNotCreated(input, field),
);

it('updates only the given fields', async () => {
  const note = await create({
    description: 'Blue',
    areaId: await createArea(),
  });
  expect(await update(note.id, { title: 'Paint' })).toEqual({
    ...note,
    title: 'Paint',
    updatedAt: expect.any(String),
  });
  expect(await update(note.id, { description: null })).toMatchObject({
    title: 'Paint',
    description: null,
    areaId: note.areaId,
  });
});

it('archives and restores a note, keeping the original time', async () => {
  const { id } = await create();
  const first = await archive(`/notes/${id}`);
  expect(first.body.archivedAt).toEqual(expect.any(String));
  const second = await archive(`/notes/${id}`);
  expect(second.body).toEqual(first.body);
  expect(await getNote(id)).toEqual(first.body);
  const restored = await send('post', `/notes/${id}/restore`).expect(200);
  expect(restored.body.archivedAt).toBeNull();
});

it('does not support deletion', async () => {
  const { id } = await create();
  await send('delete', `/notes/${id}`).expect(404);
  expect(await list()).toHaveLength(1);
});

describe("a note's area", () => {
  it("follows its project's area", async () => {
    const [home, work] = [await createArea(), await createArea('Work')];
    const projectId = await createProject({ areaId: home });
    const { id, areaId } = await create({ projectId });
    expect(areaId).toBe(home);
    await send('patch', `/projects/${projectId}`, { areaId: work }).expect(200);
    expect((await getNote(id)).areaId).toBe(work);
    expect((await list())[0]?.areaId).toBe(work);
  });

  it('is replaced on joining a project, and removed on leaving', async () => {
    const { id } = await create({ areaId: await createArea() });
    const areaId = await createArea('Work');
    const projectId = await createProject({ areaId });
    const joined = await update(id, { projectId });
    expect(joined).toMatchObject({ projectId, areaId });
    const left = await update(id, { projectId: null });
    expect(left).toMatchObject({ projectId: null, areaId: null });
  });

  it('cannot be chosen for a note in a project', async () => {
    const projectId = await createProject();
    const areaId = await createArea();
    await expectNotCreated({ title: 'a', projectId, areaId }, 'areaId');
    await expectRejected(await create({ projectId }), { areaId }, 'areaId');
    // The database refuses it too.
    const { id: userId } = await app.prisma.user.findUniqueOrThrow({
      where: { email: 'owner@example.com' },
    });
    await expect(
      app.prisma.note.create({
        data: { userId, title: 'a', projectId, areaId },
      }),
    ).rejects.toThrow('notes_area_only_without_project');
  });
});

describe.each([
  {
    field: 'projectId',
    path: '/projects',
    make: () => createProject(),
    othersId: () => app.others.projects,
  },
  {
    field: 'areaId',
    path: '/areas',
    make: () => createArea(),
    othersId: () => app.others.areas,
  },
])('$field', ({ field, path, make, othersId }) => {
  it.each([
    ['malformed', () => 'nope'],
    ['missing', () => UNKNOWN_ID],
    ["another user's", othersId],
    [
      'archived',
      async () => {
        const id = await make();
        await archive(`${path}/${id}`);
        return id;
      },
    ],
  ])('cannot be one that is %s', async (_, getId) => {
    const input = { [field]: await getId() };
    await expectNotCreated({ title: 'a', ...input }, field);
    await expectRejected(await create(), input, field);
  });

  it('is unaffected by archiving what it refers to', async () => {
    const id = await make();
    const note = await create({ [field]: id });
    await archive(`${path}/${id}`);
    expect(await getNote(note.id)).toEqual(note);
    const input = { title: 'Paint', [field]: id };
    expect(await update(note.id, input)).toMatchObject(input);
  });
});

describe('the list', () => {
  let home: string;
  let kitchen: string;

  beforeEach(async () => {
    home = await createArea('home');
    kitchen = await createProject({ areaId: home });
    const attic = await createProject({ name: 'attic' });
    const notes = {
      'in Kitchen': await create({ title: 'in Kitchen', projectId: kitchen }),
      'In attic': await create({ title: 'In attic', projectId: attic }),
      'at home': await create({ title: 'at home', areaId: home }),
      Unfiled: await create({ title: 'Unfiled' }),
    };
    // Updated in the opposite order to the one they were created in.
    for (const [index, { id }] of Object.values(notes).entries()) {
      await app.prisma.note.update({
        where: { id },
        data: {
          createdAt: new Date(Date.UTC(2026, 0, 1 + index)),
          updatedAt: new Date(Date.UTC(2026, 1, 20 - index)),
        },
      });
    }
  });

  it('starts with the most recently updated', async () => {
    expect(await titles()).toEqual([
      'in Kitchen',
      'In attic',
      'at home',
      'Unfiled',
    ]);
    const last = (await list()).at(-1);
    await update(last?.id ?? '', { description: 'Changed' });
    expect((await titles())[0]).toBe('Unfiled');
  });

  it('can be limited to a project or area, or to notes without one', async () => {
    expect(await titles(`?projectId=${kitchen}`)).toEqual(['in Kitchen']);
    expect(await titles(`?areaId=${home}`)).toEqual(['in Kitchen', 'at home']);
    expect(await titles('?projectId=none')).toEqual(['at home', 'Unfiled']);
    expect(await titles('?areaId=none')).toEqual(['In attic', 'Unfiled']);
    expect(await titles('?projectId=none&areaId=none')).toEqual(['Unfiled']);
    expect(await titles(`?areaId=${app.others.areas}`)).toEqual([]);
  });

  it('separates active and archived notes', async () => {
    const [note] = await list(`?projectId=${kitchen}`);
    await archive(`/notes/${note?.id}`);
    expect(await titles('?view=archived')).toEqual(['in Kitchen']);
    expect(await titles('?view=active')).toHaveLength(3);
    expect(await titles()).toHaveLength(4);
  });

  it.each([
    ['title', ['at home', 'In attic', 'in Kitchen', 'Unfiled']],
    ['project', ['In attic', 'in Kitchen', 'at home', 'Unfiled']],
    ['area', ['in Kitchen', 'at home', 'In attic', 'Unfiled']],
    ['createdAt', ['in Kitchen', 'In attic', 'at home', 'Unfiled']],
    ['updatedAt', ['Unfiled', 'at home', 'In attic', 'in Kitchen']],
  ])('can be sorted by %s', async (sort, expected) => {
    expect(await titles(`?sort=${sort}`)).toEqual(expected);
  });

  it.each([
    'projectId=nope',
    'projectId=',
    'areaId=nope',
    'view=all',
    'sort=description',
  ])('rejects %s', async (query) => {
    await send('get', `/notes?${query}`).expect(400);
  });
});

describe.each([
  ['get', '', undefined],
  ['patch', '', { title: 'Changed' }],
  ['post', '/archive', undefined],
  ['post', '/restore', undefined],
] as const)('%s /notes/:id%s', (method, action, body) => {
  it('returns 404 for a missing note', () =>
    send(method, `/notes/${UNKNOWN_ID}${action}`, body).expect(404));

  it("returns 404 for another user's note and leaves it alone", async () => {
    const where = { id: app.others.notes };
    const before = await app.prisma.note.findUnique({ where });
    await send(method, `/notes/${where.id}${action}`, body).expect(404);
    expect(before).not.toBeNull();
    expect(await app.prisma.note.findUnique({ where })).toEqual(before);
  });
});
