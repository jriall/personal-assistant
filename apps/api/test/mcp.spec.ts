import { randomUUID } from 'node:crypto';
import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AreaSuggester } from '../src/area-suggestions/area-suggester.js';
import { today } from '../src/validation/today.js';
import { Attempt } from './claude.js';
import { UNKNOWN_ID, useSignedInApp } from './signed-in-app.js';

const LISTED_FIELDS = [
  'id',
  'title',
  'action',
  'status',
  'priority',
  'dueDate',
  'project',
  'area',
  'repeats',
  'completedAt',
  'archivedAt',
  'createdAt',
  'updatedAt',
];

const PROJECT_FIELDS = [
  'id',
  'name',
  'status',
  'dueDate',
  'area',
  'description',
  'archivedAt',
  'createdAt',
  'updatedAt',
];

const NOTE_FIELDS = [
  'id',
  'title',
  'project',
  'area',
  'archivedAt',
  'createdAt',
  'updatedAt',
];

const BOOK_FIELDS = [
  'id',
  'title',
  'author',
  'status',
  'rating',
  'startDate',
  'finishDate',
  'areas',
  'archivedAt',
  'createdAt',
  'updatedAt',
];

const BIRTHDAY_FIELDS = [
  'id',
  'name',
  'day',
  'month',
  'year',
  'nextDate',
  'nextAge',
  'archivedAt',
  'createdAt',
  'updatedAt',
];

const AREA_FIELDS = [
  'id',
  'name',
  'description',
  'archivedAt',
  'createdAt',
  'updatedAt',
];

describe('mcp', () => {
  const app = useSignedInApp();
  let client: Client;
  let ownerId: string;
  let token: string;

  async function connect(mode: 'legacy' | { pin: string }) {
    const connected = new Client(
      { name: 'test', version: '1.0.0' },
      { versionNegotiation: { mode } },
    );
    const transport = new StreamableHTTPClientTransport(
      new URL(`${await app.listen()}/mcp`),
      {
        requestInit: { headers: { authorization: `Bearer ${token}` } },
      },
    );
    await connected.connect(transport);
    return connected;
  }

  beforeEach(async () => {
    const attempt = new Attempt(await app.listen(), { token: app.token });
    ({ access_token: token } = await attempt.connect());
    client = await connect({ pin: '2026-07-28' });
    const owner = await app.prisma.user.findUniqueOrThrow({
      where: { email: 'owner@example.com' },
    });
    ownerId = owner.id;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    await client.close();
  });

  const call = (name: string, args: Record<string, unknown> = {}) =>
    client.callTool({ name, arguments: args });

  async function listTasks(args?: Record<string, unknown>) {
    const { structuredContent } = await call('list_tasks', args);
    return structuredContent as {
      tasks: Record<string, unknown>[];
      total: number;
    };
  }

  const titles = async (view?: string) =>
    (await listTasks({ view })).tasks.map(({ title }) => title);

  const createTask = async (input: object) => {
    const { body } = await app.send('post', '/tasks', input).expect(201);
    return body as { id: string };
  };

  /** Everything that the API says about a task, not only what Claude sees. */
  const getTask = async (id: string) => {
    const { body } = await app.send('get', `/tasks/${id}`).expect(200);
    return body as Record<string, unknown>;
  };

  const createProject = async (input: object) => {
    const { body } = await app.send('post', '/projects', input).expect(201);
    return body as { id: string };
  };

  const createArea = async (input: object) => {
    const { body } = await app.send('post', '/areas', input).expect(201);
    return body as { id: string };
  };

  const createNote = async (input: object) => {
    const { body } = await app.send('post', '/notes', input).expect(201);
    return body as { id: string };
  };

  async function listNotes(args?: Record<string, unknown>) {
    const { structuredContent } = await call('list_notes', args);
    return structuredContent as {
      notes: Record<string, unknown>[];
      total: number;
    };
  }

  const createBook = async (input: object) => {
    const { body } = await app.send('post', '/books', input).expect(201);
    return body as { id: string };
  };

  async function listBooks(args?: Record<string, unknown>) {
    const { structuredContent } = await call('list_books', args);
    return structuredContent as {
      books: Record<string, unknown>[];
      total: number;
    };
  }

  /** The names in a list of projects or areas. */
  async function names(
    kind: 'projects' | 'areas',
    args?: Record<string, unknown>,
  ) {
    const { structuredContent } = await call(`list_${kind}`, args);
    const lists = structuredContent as Record<string, { name: string }[]>;
    return lists[kind]?.map(({ name }) => name);
  }

  const send = (method: 'get' | 'post') =>
    app.sendSignedOut(method, '/mcp').auth(token, { type: 'bearer' });

  it('tells apps that are not connected how to connect', () =>
    app
      .sendSignedOut('post', '/mcp')
      .expect(401)
      .expect(
        'WWW-Authenticate',
        'Bearer resource_metadata="http://localhost:3000/api/.well-known/oauth-protected-resource/mcp", scope="tasks:read tasks:create tasks:update tasks:add_to_descriptions projects:read areas:read notes:read notes:create books:read books:create books:update_status birthdays:read birthdays:create birthdays:update"',
      ));

  it('rejects requests from other sites', () =>
    send('post').set('origin', 'https://example.com').expect(403));

  it('does not keep connections open', () =>
    send('get').set('accept', 'text/event-stream').expect(405));

  // Clients can use this to decide when to ask the user first.
  it('says which tools only read', async () => {
    const { tools } = await client.listTools();
    expect(
      tools.map(({ name, annotations }) => [name, annotations?.readOnlyHint]),
    ).toEqual([
      ['list_tasks', true],
      ['get_task', true],
      ['create_task', false],
      ['update_task', false],
      ['add_to_task_description', false],
      ['list_projects', true],
      ['get_project', true],
      ['list_areas', true],
      ['get_area', true],
      ['list_notes', true],
      ['get_note', true],
      ['create_note', false],
      ['list_books', true],
      ['get_book', true],
      ['create_book', false],
      ['update_book_status', false],
      ['list_birthdays', true],
      ['create_birthday', false],
      ['update_birthday', false],
      ['search', true],
    ]);
  });

  it('works with clients that use the older protocol', async () => {
    await createTask({ title: 'Buy milk' });
    const older = await connect('legacy');
    const { structuredContent } = await older.callTool({
      name: 'list_tasks',
      arguments: {},
    });
    await older.close();
    expect(structuredContent).toMatchObject({
      tasks: [{ title: 'Buy milk' }],
      total: 1,
    });
  });

  // Claude can see these, so the owner must approve any that are added.
  it('shows only the approved fields', async () => {
    const { id } = await createTask({ title: 'Buy milk', description: 'Oat' });
    const { tasks } = await listTasks();
    expect(tasks.map((task) => Object.keys(task))).toEqual([LISTED_FIELDS]);
    const { structuredContent } = await call('get_task', { id });
    expect(Object.keys(structuredContent as object)).toEqual([
      ...LISTED_FIELDS,
      'description',
    ]);
  });

  it('shows that a task repeats, but not a hidden one', async () => {
    const recurring = await app.prisma.recurringTask.create({
      data: {
        userId: ownerId,
        title: 'Water the plants',
        repeatFrom: 'completion',
        repeatEvery: 2,
        repeatUnit: 'week',
        startsOn: new Date('2027-01-27'),
      },
    });
    const add = (occurrence: number, withdrawnAt?: Date) =>
      app.prisma.task.create({
        data: {
          userId: ownerId,
          title: `Water the plants ${occurrence}`,
          recurringTaskId: recurring.id,
          occurrence,
          scheduledOn: new Date('2027-01-27'),
          withdrawnAt,
        },
      });
    const shown = await add(1);
    const hidden = await add(2, new Date());

    const repeats = { repeatFrom: 'completion', every: 2, unit: 'week' };
    const { tasks, total } = await listTasks();
    expect(total).toBe(1);
    expect(tasks).toMatchObject([{ id: shown.id, repeats }]);
    const opened = await call('get_task', { id: shown.id });
    expect(opened.structuredContent).toMatchObject({ repeats });
    expect((await call('get_task', { id: hidden.id })).isError).toBe(true);
    const found = await call('search', { text: 'plants' });
    expect(found.structuredContent).toMatchObject({ total: 1 });
  });

  it('shows only the approved fields of projects and areas', async () => {
    const home = await createArea({ name: 'Home', description: 'The flat' });
    const kitchen = await createProject({
      name: 'Kitchen',
      description: 'Paint it',
      dueDate: '2026-01-02',
      areaId: home.id,
    });
    const project = {
      id: kitchen.id,
      name: 'Kitchen',
      status: 'not_started',
      dueDate: '2026-01-02',
      area: 'Home',
      description: 'Paint it',
    };
    const area = { id: home.id, name: 'Home', description: 'The flat' };

    const projects = (await call('list_projects')).structuredContent as {
      projects: object[];
    };
    expect(projects).toMatchObject({ projects: [project], total: 1 });
    expect(projects.projects.map(Object.keys)).toEqual([PROJECT_FIELDS]);
    const openedProject = await call('get_project', { id: kitchen.id });
    expect(openedProject.structuredContent).toEqual(projects.projects[0]);

    const areas = (await call('list_areas')).structuredContent as {
      areas: object[];
    };
    expect(areas).toMatchObject({ areas: [area], total: 1 });
    expect(areas.areas.map(Object.keys)).toEqual([AREA_FIELDS]);
    const openedArea = await call('get_area', { id: home.id });
    expect(openedArea.structuredContent).toEqual(areas.areas[0]);
  });

  it('lists the projects and areas that it is asked for', async () => {
    const home = await createArea({ name: 'Home' });
    const old = await createArea({ name: 'Old area' });
    await app.send('post', `/areas/${old.id}/archive`).expect(200);
    await createProject({ name: 'Kitchen', areaId: home.id });
    await createProject({ name: 'Finished', status: 'done' });
    const project = await createProject({ name: 'Old project' });
    await app.send('post', `/projects/${project.id}/archive`).expect(200);

    expect(await names('areas')).toEqual(['Home']);
    expect(await names('areas', { view: 'archived' })).toEqual(['Old area']);
    expect(await names('projects')).toEqual(['Finished', 'Kitchen']);
    expect(await names('projects', { limit: 1, offset: 1 })).toEqual([
      'Kitchen',
    ]);
    expect(await names('projects', { status: 'done' })).toEqual(['Finished']);
    expect(await names('projects', { areaId: home.id })).toEqual(['Kitchen']);
    expect(await names('projects', { view: 'archived' })).toEqual([
      'Old project',
    ]);
  });

  it('lists the tasks in a project or an area', async () => {
    const home = await createArea({ name: 'Home' });
    const kitchen = await createProject({ name: 'Kitchen', areaId: home.id });
    await createTask({ title: 'In the project', projectId: kitchen.id });
    await createTask({ title: 'In the area', areaId: home.id });
    await createTask({ title: 'In neither' });
    const inProject = await listTasks({ projectId: kitchen.id });
    expect(inProject).toMatchObject({
      tasks: [{ title: 'In the project' }],
      total: 1,
    });
    const inArea = await listTasks({ areaId: home.id });
    expect(inArea.tasks.map(({ title }) => title)).toEqual([
      'In the area',
      'In the project',
    ]);
  });

  it('shows the names of projects and areas', async () => {
    const data = { userId: ownerId };
    const home = await app.prisma.area.create({
      data: { ...data, name: 'Home' },
    });
    const work = await app.prisma.area.create({
      data: { ...data, name: 'Work' },
    });
    const kitchen = await app.prisma.project.create({
      data: { ...data, name: 'Kitchen', areaId: home.id },
    });
    await createTask({ title: 'In a project', projectId: kitchen.id });
    await createTask({ title: 'In an area', areaId: work.id });
    await createTask({ title: 'In neither' });
    expect((await listTasks()).tasks).toMatchObject([
      { title: 'In neither', project: null, area: null },
      { title: 'In an area', project: null, area: 'Work' },
      { title: 'In a project', project: 'Kitchen', area: 'Home' },
    ]);
  });

  it('lists unfinished tasks unless asked for others', async () => {
    await createTask({ title: 'Inbox' });
    await createTask({ title: 'Next', action: 'next', status: 'in_progress' });
    await createTask({ title: 'Done', status: 'done' });
    const { id } = await createTask({ title: 'Archived' });
    await app.send('post', `/tasks/${id}/archive`).expect(200);
    expect(await titles()).toEqual(['Next', 'Inbox']);
    expect(await titles('next')).toEqual(['Next']);
    expect(await titles('completed')).toEqual(['Done']);
    expect(await titles('archived')).toEqual(['Archived']);
  });

  it('lists a page at a time', async () => {
    for (const title of ['First', 'Second', 'Third'])
      await createTask({ title });
    const { tasks, total } = await listTasks({ limit: 1, offset: 1 });
    expect(tasks.map(({ title }) => title)).toEqual(['Second']);
    expect(total).toBe(3);
  });

  it.each([
    ['list_tasks', { limit: 51 }],
    ['list_tasks', { view: 'everything' }],
    ['list_tasks', { veiw: 'inbox' }],
    ['get_task', { id: 'milk' }],
    ['list_projects', { limit: 51 }],
    ['list_projects', { status: 'finished' }],
    ['list_areas', { view: 'everything' }],
    ['list_notes', { limit: 51 }],
    ['list_notes', { projectId: 'none' }],
    ['list_books', { limit: 51 }],
    ['list_birthdays', { limit: 51 }],
    ['list_birthdays', { view: 'everything' }],
    ['create_birthday', { name: 'Ada' }],
    ['search', {}],
    ['search', { text: 'a', limit: 51 }],
    ['list_books', { view: 'finished' }],
  ])('%s rejects %j', async (name, args) => {
    const { isError, content } = await call(name, args);
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain('Invalid arguments');
  });

  it.each([
    ['get_task', 'tasks', 'Task not found'],
    ['get_project', 'projects', 'Project not found'],
    ['get_area', 'areas', 'Area not found'],
    ['get_note', 'notes', 'Note not found'],
    ['get_book', 'books', 'Book not found'],
  ] as const)(
    '%s says so when it is missing or belongs to someone else',
    async (tool, kind, text) => {
      for (const id of [UNKNOWN_ID, app.others[kind]]) {
        expect(await call(tool, { id })).toMatchObject({
          isError: true,
          content: [{ type: 'text', text }],
        });
      }
    },
  );

  it('creates a task in the inbox', async () => {
    const { structuredContent } = await call('create_task', {
      title: ' Call the bank ',
      dueDate: '2026-01-02',
    });
    expect(structuredContent).toMatchObject({
      title: 'Call the bank',
      description: null,
      action: 'inbox',
      status: 'not_started',
      priority: null,
      dueDate: '2026-01-02',
    });
    expect((await listTasks()).tasks).toMatchObject([
      { title: 'Call the bank' },
    ]);
    expect(
      await app.prisma.event.findMany({
        where: { itemType: 'task' },
      }),
    ).toMatchObject([
      { name: 'task.created', source: 'claude', deviceTimeZone: null },
    ]);
  });

  it('creates a task with every field', async () => {
    const input = {
      title: 'Call the bank',
      description: '- [ ] Find the **number**',
      action: 'scheduled',
      priority: 'high',
      dueDate: '2026-01-02',
    };
    const { structuredContent } = await call('create_task', input);
    expect(structuredContent).toMatchObject(input);
  });

  it('creates a task in a project or an area', async () => {
    const home = await createArea({ name: 'Home' });
    const kitchen = await createProject({ name: 'Kitchen', areaId: home.id });
    const inProject = await call('create_task', {
      title: 'Paint',
      projectId: kitchen.id,
    });
    expect(inProject.structuredContent).toMatchObject({
      project: 'Kitchen',
      area: 'Home',
    });
    const inArea = await call('create_task', {
      title: 'Clean',
      areaId: home.id,
    });
    expect(inArea.structuredContent).toMatchObject({
      project: null,
      area: 'Home',
    });
  });

  it.each([
    [{ title: ' ' }, 'title: title should not be empty'],
    [{ title: 'a'.repeat(501) }, 'title: title must be shorter'],
    [{ title: 'a', dueDate: '2026-02-30' }, 'dueDate: dueDate must be a date'],
    [
      { title: 'a', action: 'scheduled' },
      'dueDate: A scheduled task must have a due date',
    ],
    [{ title: 'a', projectId: 'kitchen' }, 'projectId: projectId must be'],
    [{ title: 'a', projectId: UNKNOWN_ID }, 'projectId: Project not found'],
    [{ title: 'a', areaId: UNKNOWN_ID }, 'areaId: Area not found'],
    [
      { title: 'a', projectId: UNKNOWN_ID, areaId: UNKNOWN_ID },
      "areaId: A task in a project takes the project's area",
    ],
  ])('explains why it cannot create a task', async (input, reason) => {
    const { isError, content } = await call('create_task', input);
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(reason);
    expect((await listTasks()).total).toBe(0);
  });

  describe('creating a task with area suggestions on', () => {
    let home: string;
    let work: string;

    function suggestArea(areaId: string | null) {
      const suggester = app.find(AreaSuggester);
      vi.spyOn(suggester, 'isOn', 'get').mockReturnValue(true);
      return vi.spyOn(suggester, 'suggest').mockResolvedValue({
        outcome: areaId ? 'suggested' : 'none',
        areaId,
        model: 'claude-haiku-5-5',
        inputTokens: 1,
        outputTokens: 1,
        durationMs: 1,
      });
    }

    beforeEach(async () => {
      home = (await createArea({ name: 'Home' })).id;
      work = (await createArea({ name: 'Work' })).id;
    });

    it('chooses the area, and says so', async () => {
      const suggest = suggestArea(home);
      const { structuredContent } = await call('create_task', {
        title: ' Clean the oven ',
      });
      expect(structuredContent).toMatchObject({
        title: 'Clean the oven',
        area: 'Home',
        areaWasSuggested: true,
      });
      expect(Object.keys(structuredContent as object)).toEqual([
        ...LISTED_FIELDS,
        'description',
        'areaWasSuggested',
      ]);
      expect(suggest).toHaveBeenCalledExactlyOnceWith(
        'Clean the oven',
        expect.any(Array),
      );
    });

    it('lets the area be corrected, which the events show', async () => {
      suggestArea(home);
      const { structuredContent } = await call('create_task', {
        title: 'Clean the oven',
      });
      const { id } = structuredContent as { id: string };
      const corrected = await call('update_task', { id, areaId: work });
      expect(corrected.structuredContent).toMatchObject({ area: 'Work' });
      expect(
        await app.prisma.event.findMany({
          where: {
            OR: [{ itemId: id }, { name: 'area_suggestion.requested' }],
          },
          orderBy: { id: 'asc' },
        }),
      ).toMatchObject([
        {
          name: 'area_suggestion.requested',
          source: 'claude',
          data: { taskId: id, areaId: home },
        },
        { name: 'task.created', source: 'claude' },
        {
          name: 'task.updated',
          source: 'claude',
          data: { changes: { areaId: { from: home, to: work } } },
        },
      ]);
    });

    it('leaves out the area if none is suggested', async () => {
      suggestArea(null);
      const { structuredContent } = await call('create_task', {
        title: 'Clean the oven',
      });
      expect(structuredContent).toMatchObject({
        area: null,
        areaWasSuggested: false,
      });
    });

    it('asks nothing if the user said where it goes', async () => {
      const suggest = suggestArea(home);
      const { id: projectId } = await createProject({ name: 'Kitchen' });
      for (const [place, area] of [
        [{ areaId: work }, 'Work'],
        [{ areaId: null }, null],
        [{ projectId }, null],
      ] as const) {
        const { structuredContent } = await call('create_task', {
          title: 'Clean the oven',
          ...place,
        });
        expect(structuredContent).toMatchObject({
          area,
          areaWasSuggested: false,
        });
      }
      expect(suggest).not.toHaveBeenCalled();
    });

    it('asks nothing about a task that is not valid', async () => {
      const suggest = suggestArea(home);
      const { isError } = await call('create_task', { title: ' ' });
      expect(isError).toBe(true);
      expect(suggest).not.toHaveBeenCalled();
    });
  });

  it('changes only the due date of a task', async () => {
    const { id: projectId } = await createProject({ name: 'Kitchen' });
    const { id } = await createTask({
      title: 'Paint',
      description: 'Two **coats**',
      action: 'scheduled',
      status: 'in_progress',
      priority: 'high',
      dueDate: '2026-01-02',
      projectId,
    });
    const before = await getTask(id);
    await app.prisma.event.deleteMany();

    const { structuredContent } = await call('update_task', {
      id,
      dueDate: '2026-01-09',
    });
    expect(structuredContent).toMatchObject({
      id,
      title: 'Paint',
      dueDate: '2026-01-09',
      project: 'Kitchen',
    });
    expect(Object.keys(structuredContent as object)).toEqual(LISTED_FIELDS);
    expect(await getTask(id)).toEqual({
      ...before,
      dueDate: '2026-01-09',
      updatedAt: expect.any(String) as string,
    });
    expect(await app.prisma.event.findMany()).toMatchObject([
      {
        name: 'task.updated',
        source: 'claude',
        itemId: id,
        data: {
          changes: { dueDate: { from: '2026-01-02', to: '2026-01-09' } },
        },
      },
    ]);
  });

  it('changes and removes every other field of a task', async () => {
    const { id: areaId } = await createArea({ name: 'Home' });
    const { id: projectId } = await createProject({ name: 'Kitchen' });
    const { id } = await createTask({
      title: 'Paint',
      description: 'Two **coats**',
      dueDate: '2026-01-02',
    });
    const update = async (input: object) => {
      const result = await call('update_task', { id, ...input });
      expect(result.isError).toBeFalsy();
      return result.structuredContent;
    };

    const fields = {
      title: 'Paint the walls',
      action: 'next',
      status: 'done',
      priority: 'low',
    };
    expect(await update({ ...fields, areaId })).toMatchObject({
      ...fields,
      area: 'Home',
      completedAt: expect.any(String) as string,
    });
    expect(await update({ status: 'not_started' })).toMatchObject({
      status: 'not_started',
      completedAt: null,
    });
    expect(await update({ areaId: null })).toMatchObject({ area: null });
    expect(await update({ projectId })).toMatchObject({ project: 'Kitchen' });
    expect(
      await update({
        priority: null,
        dueDate: null,
        projectId: null,
      }),
    ).toMatchObject({ priority: null, dueDate: null, project: null });
    expect(await getTask(id)).toMatchObject({
      title: 'Paint the walls',
      description: 'Two **coats**',
      action: 'next',
      priority: null,
      dueDate: null,
      projectId: null,
      areaId: null,
    });
  });

  it('brings up the next task, counted from the day it was done', async () => {
    await app
      .send('post', '/recurring-tasks', {
        id: randomUUID(),
        title: 'Water the plants',
        schedule: {
          repeatFrom: 'completion',
          every: 1,
          unit: 'week',
          startsOn: '2026-01-05',
        },
      })
      .expect(201);
    const [current] = (await listTasks()).tasks;
    const id = current?.id as string;
    const { structuredContent } = await call('update_task', {
      id,
      status: 'done',
      finishedOn: '2026-01-07',
    });
    expect(structuredContent).toMatchObject({ id, status: 'done' });
    expect(await getTask(id)).toMatchObject({ finishedOn: '2026-01-07' });
    const { tasks } = await listTasks();
    expect(tasks).toMatchObject([
      { title: 'Water the plants', dueDate: '2026-01-14' },
    ]);
    expect(tasks[0]?.id).not.toBe(id);
  });

  it.each([
    [{ status: 'finished' }, 'status: Invalid option'],
    [{ archivedAt: null }, 'Unrecognized key: \\"archivedAt\\"'],
    [{ description: 'New' }, 'Unrecognized key: \\"description\\"'],
    [{ title: ' ' }, 'title: title should not be empty'],
    [{ dueDate: '2026-02-30' }, 'dueDate: dueDate must be a date'],
    [{ action: 'scheduled' }, 'dueDate: A scheduled task must have a due date'],
    [{ projectId: UNKNOWN_ID }, 'projectId: Project not found'],
    [
      { status: 'done', finishedOn: '2026-01-02' },
      'finishedOn: Only a recurring task has the day it was finished',
    ],
  ])('explains why it cannot change a task to %j', async (input, reason) => {
    const { id } = await createTask({ title: 'Call the bank' });
    const before = await getTask(id);
    // The rest of a refused change must not be saved either.
    const { isError, content } = await call('update_task', {
      id,
      priority: 'high',
      ...input,
    });
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(reason);
    expect(await getTask(id)).toEqual(before);
  });

  it("cannot change someone else's task", async () => {
    const find = () =>
      app.prisma.task.findUniqueOrThrow({ where: { id: app.others.tasks } });
    const before = await find();
    for (const id of [UNKNOWN_ID, app.others.tasks]) {
      expect(await call('update_task', { id, title: 'Changed' })).toMatchObject(
        {
          isError: true,
          content: [{ type: 'text', text: 'Task not found' }],
        },
      );
    }
    expect(await find()).toEqual(before);
  });

  it('adds to the end of a description, and changes nothing else', async () => {
    vi.useFakeTimers({
      toFake: ['Date'],
      now: new Date('2026-07-01T23:05:00Z'),
    });
    const existing = '- Two **coats**\n- Blue  \n';
    const { id } = await createTask({ title: 'Paint', description: existing });
    const before = await getTask(id);
    await app.prisma.event.deleteMany();

    const { structuredContent } = await call('add_to_task_description', {
      id,
      text: '  Buy a _roller_\n',
    });
    expect(structuredContent).toMatchObject({ id, title: 'Paint' });
    expect(Object.keys(structuredContent as object)).toEqual(LISTED_FIELDS);
    const description = `${existing}\n\n*Added by Claude on 2 July 2026 at 00:05*\n\nBuy a _roller_`;
    expect(await getTask(id)).toEqual({
      ...before,
      description,
      updatedAt: expect.any(String) as string,
    });
    const events = await app.prisma.event.findMany();
    expect(events).toMatchObject([
      {
        name: 'task.updated',
        source: 'claude',
        itemId: id,
        data: {
          changes: {
            descriptionLength: {
              from: existing.length,
              to: description.length,
            },
          },
        },
      },
    ]);
    const data = JSON.stringify(events.map((event) => event.data));
    expect(data).not.toContain('roller');
  });

  it('keeps everything that is added to a description at once', async () => {
    const { id } = await createTask({ title: 'Paint' });
    const texts = ['One', 'Two', 'Three'];
    await Promise.all(
      texts.map((text) => call('add_to_task_description', { id, text })),
    );
    const { description } = await getTask(id);
    for (const text of texts) expect(description).toContain(text);
  });

  it.each([
    [{ text: ' ' }, 'text: text should not be empty'],
    [{ text: 'a'.repeat(20_001) }, 'text: text must be shorter'],
    [{ text: 'a'.repeat(19_990) }, 'text: The description would be longer'],
    [{ text: 'New', description: '' }, 'Unrecognized key'],
    [{ id: UNKNOWN_ID, text: 'New' }, 'Task not found'],
  ])('explains why it cannot add to a description', async (input, reason) => {
    const { id } = await createTask({ title: 'Paint', description: 'Blue' });
    const before = await getTask(id);
    const { isError, content } = await call('add_to_task_description', {
      id,
      ...input,
    });
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(reason);
    expect(await getTask(id)).toEqual(before);
  });

  it("cannot add to the description of someone else's task", async () => {
    const find = () =>
      app.prisma.task.findUniqueOrThrow({ where: { id: app.others.tasks } });
    const before = await find();
    const input = { id: app.others.tasks, text: 'New' };
    expect(await call('add_to_task_description', input)).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: 'Task not found' }],
    });
    expect(await find()).toEqual(before);
  });

  it('records what Claude read, and not what failed', async () => {
    const { id } = await createTask({ title: 'Private' });
    await app.prisma.event.deleteMany();
    await call('list_tasks', { view: 'inbox', limit: 10 });
    await call('get_task', { id });
    await call('get_task', { id: UNKNOWN_ID });
    await call('list_tasks', { view: 'nonsense' });
    const events = await app.prisma.event.findMany({ orderBy: { id: 'asc' } });
    expect(events).toMatchObject([
      { name: 'claude.tasks_listed', source: 'claude', itemId: null },
      {
        name: 'claude.task_opened',
        source: 'claude',
        itemType: 'task',
        itemId: id,
      },
    ]);
    expect(events.map(({ data }) => data)).toEqual([
      {
        view: 'inbox',
        projectId: null,
        areaId: null,
        limit: 10,
        offset: 0,
        returnedCount: 1,
        totalCount: 1,
      },
      {},
    ]);
  });

  it('records which projects and areas Claude read', async () => {
    const area = await createArea({ name: 'Private' });
    const project = await createProject({ name: 'Private', areaId: area.id });
    await app.prisma.event.deleteMany();
    await call('list_projects', { areaId: area.id });
    await call('get_project', { id: project.id });
    await call('list_areas');
    await call('get_area', { id: area.id });
    await call('get_project', { id: UNKNOWN_ID });
    await call('get_area', { id: UNKNOWN_ID });
    const page = {
      view: 'active',
      limit: 50,
      offset: 0,
      returnedCount: 1,
      totalCount: 1,
    };
    const events = await app.prisma.event.findMany({
      orderBy: { id: 'asc' },
      select: { name: true, itemType: true, itemId: true, data: true },
    });
    expect(events).toEqual([
      {
        name: 'claude.projects_listed',
        itemType: null,
        itemId: null,
        data: { ...page, status: null, areaId: area.id },
      },
      {
        name: 'claude.project_opened',
        itemType: 'project',
        itemId: project.id,
        data: {},
      },
      {
        name: 'claude.areas_listed',
        itemType: null,
        itemId: null,
        data: page,
      },
      {
        name: 'claude.area_opened',
        itemType: 'area',
        itemId: area.id,
        data: {},
      },
    ]);
  });

  it('shows only the approved fields of notes', async () => {
    const { id } = await createNote({ title: 'Paint', description: 'Blue' });
    const { notes } = await listNotes();
    expect(notes).toMatchObject([
      { title: 'Paint', excerpt: 'Blue', hasMore: false },
    ]);
    expect(notes.map((note) => Object.keys(note))).toEqual([
      [...NOTE_FIELDS, 'excerpt', 'hasMore'],
    ]);
    const { structuredContent } = await call('get_note', { id });
    expect(structuredContent).toMatchObject({ description: 'Blue' });
    expect(Object.keys(structuredContent as object)).toEqual([
      ...NOTE_FIELDS,
      'description',
    ]);
  });

  it.each([
    ['no text', undefined, null, false],
    ['as much as fits', 'a'.repeat(500), 'a'.repeat(500), false],
    ['more than fits', 'a'.repeat(501), 'a'.repeat(500), true],
    ['an emoji at the end', `${'a'.repeat(499)}🎨`, 'a'.repeat(499), true],
  ])('lists the start of a note with %s', async (_, text, excerpt, hasMore) => {
    await createNote({ title: 'Paint', description: text });
    expect((await listNotes()).notes).toMatchObject([{ excerpt, hasMore }]);
  });

  it('creates and opens the longest note', async () => {
    const description = '"\n'.repeat(50_000);
    const created = await call('create_note', { title: 'Long', description });
    expect(created.structuredContent).toMatchObject({
      excerpt: description.slice(0, 500),
      hasMore: true,
    });
    const { id } = created.structuredContent as { id: string };
    const opened = await call('get_note', { id });
    expect(opened.structuredContent).toMatchObject({ description });
    // What Claude Code is told to allow must be enough for it.
    const { tools } = await client.listTools();
    const limit = tools.find(({ name }) => name === 'get_note')?._meta?.[
      'anthropic/maxResultSizeChars'
    ];
    expect(JSON.stringify(opened.structuredContent).length).toBeLessThan(
      Number(limit),
    );
  });

  it('lists the notes that it is asked for', async () => {
    const home = await createArea({ name: 'Home' });
    const kitchen = await createProject({ name: 'Kitchen', areaId: home.id });
    await createNote({ title: 'In the project', projectId: kitchen.id });
    await createNote({ title: 'In the area', areaId: home.id });
    await createNote({ title: 'In neither' });
    const { id } = await createNote({ title: 'Archived' });
    await app.send('post', `/notes/${id}/archive`).expect(200);
    const inNeither = { title: 'In neither', project: null, area: null };
    const inArea = { title: 'In the area', project: null, area: 'Home' };
    const inProject = {
      title: 'In the project',
      project: 'Kitchen',
      area: 'Home',
    };
    expect(await listNotes()).toMatchObject({
      notes: [inNeither, inArea, inProject],
      total: 3,
    });
    expect(await listNotes({ limit: 1, offset: 1 })).toMatchObject({
      notes: [inArea],
      total: 3,
    });
    expect(await listNotes({ projectId: kitchen.id })).toMatchObject({
      notes: [inProject],
      total: 1,
    });
    expect(await listNotes({ areaId: home.id })).toMatchObject({
      notes: [inArea, inProject],
      total: 2,
    });
    expect(await listNotes({ view: 'archived' })).toMatchObject({
      notes: [{ title: 'Archived' }],
      total: 1,
    });
  });

  it('creates a note in a project or an area', async () => {
    const home = await createArea({ name: 'Home' });
    const kitchen = await createProject({ name: 'Kitchen', areaId: home.id });
    await app.prisma.event.deleteMany();
    const inProject = await call('create_note', {
      title: ' Paint ',
      projectId: kitchen.id,
    });
    expect(inProject.structuredContent).toMatchObject({
      title: 'Paint',
      excerpt: null,
      hasMore: false,
      project: 'Kitchen',
      area: 'Home',
    });
    const inArea = await call('create_note', {
      title: 'Clean',
      areaId: home.id,
    });
    expect(inArea.structuredContent).toMatchObject({
      project: null,
      area: 'Home',
    });
    const created = { name: 'note.created', source: 'claude' };
    expect(
      await app.prisma.event.findMany({ orderBy: { id: 'asc' } }),
    ).toMatchObject([created, created]);
  });

  it.each([
    [{ title: ' ' }, 'title: title should not be empty'],
    [
      { title: 'a', description: 'a'.repeat(100_001) },
      'description: description must be shorter',
    ],
    [{ title: 'a', projectId: UNKNOWN_ID }, 'projectId: Project not found'],
    [{ title: 'a', areaId: UNKNOWN_ID }, 'areaId: Area not found'],
    [
      { title: 'a', projectId: UNKNOWN_ID, areaId: UNKNOWN_ID },
      "areaId: A note in a project takes the project's area",
    ],
  ])('explains why it cannot create a note', async (input, reason) => {
    const { isError, content } = await call('create_note', input);
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(reason);
    expect((await listNotes()).total).toBe(0);
  });

  it('records which notes Claude read, without their text', async () => {
    const { id } = await createNote({
      title: 'Private',
      description: 'Secret',
    });
    await app.prisma.event.deleteMany();
    await call('list_notes');
    await call('get_note', { id });
    await call('get_note', { id: UNKNOWN_ID });
    const events = await app.prisma.event.findMany({
      orderBy: { id: 'asc' },
      select: { name: true, itemType: true, itemId: true, data: true },
    });
    expect(events).toEqual([
      {
        name: 'claude.notes_listed',
        itemType: null,
        itemId: null,
        data: {
          view: 'active',
          projectId: null,
          areaId: null,
          limit: 50,
          offset: 0,
          returnedCount: 1,
          totalCount: 1,
        },
      },
      { name: 'claude.note_opened', itemType: 'note', itemId: id, data: {} },
    ]);
  });

  it('shows only the approved fields of books', async () => {
    const work = await createArea({ name: 'Work' });
    const home = await createArea({ name: 'Home' });
    const input = {
      title: 'Dune',
      author: 'Frank Herbert',
      description: 'Sand',
      status: 'read',
      rating: 5,
      startDate: '2026-01-02',
      finishDate: '2026-01-03',
    };
    const { id } = await createBook({ ...input, areaIds: [work.id, home.id] });
    const { books } = await listBooks();
    expect(books).toMatchObject([{ ...input, id, areas: ['Home', 'Work'] }]);
    expect(books.map((book) => Object.keys(book))).toEqual([
      [...BOOK_FIELDS, 'description'],
    ]);
    const { structuredContent } = await call('get_book', { id });
    expect(structuredContent).toEqual(books[0]);
  });

  it('lists the books that it is asked for', async () => {
    const home = await createArea({ name: 'Home' });
    await createBook({ title: 'Wanted', areaIds: [home.id] });
    await createBook({ title: 'Started', status: 'reading' });
    await createBook({ title: 'Finished', status: 'read' });
    const { id } = await createBook({ title: 'Archived' });
    await app.send('post', `/books/${id}/archive`).expect(200);
    const find = async (args?: Record<string, unknown>) =>
      (await listBooks(args)).books.map(({ title }) => title);
    expect(await find()).toEqual(['Finished', 'Started', 'Wanted']);
    expect(await find({ view: 'want_to_read' })).toEqual(['Wanted']);
    expect(await find({ view: 'reading' })).toEqual(['Started']);
    expect(await find({ view: 'read' })).toEqual(['Finished']);
    expect(await find({ view: 'archived' })).toEqual(['Archived']);
    expect(await find({ areaId: home.id })).toEqual(['Wanted']);
    expect(await listBooks({ limit: 1, offset: 1 })).toMatchObject({
      books: [{ title: 'Started' }],
      total: 3,
    });
  });

  it('creates a book to read', async () => {
    const { structuredContent } = await call('create_book', {
      title: ' Dune ',
    });
    expect(structuredContent).toMatchObject({
      title: 'Dune',
      author: null,
      status: 'want_to_read',
      rating: null,
      startDate: null,
      finishDate: null,
      areas: [],
    });
    expect(Object.keys(structuredContent as object)).toEqual(BOOK_FIELDS);
    expect(
      await app.prisma.event.findMany({ where: { itemType: 'book' } }),
    ).toMatchObject([{ name: 'book.created', source: 'claude' }]);
  });

  it('creates a book with every field', async () => {
    const home = await createArea({ name: 'Home' });
    const input = {
      title: 'Dune',
      author: 'Frank Herbert',
      status: 'read',
      rating: 5,
      startDate: '2026-01-02',
      finishDate: '2026-01-03',
    };
    const { structuredContent } = await call('create_book', {
      ...input,
      description: 'Sand',
      areaIds: [home.id],
    });
    expect(structuredContent).toMatchObject({ ...input, areas: ['Home'] });
    expect((await listBooks()).books).toMatchObject([{ description: 'Sand' }]);
  });

  it('fills in today for a book unless told that the date is unknown', async () => {
    // Stops it becoming tomorrow during the test.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date() });
    const { timeZone } = await app.prisma.user.findUniqueOrThrow({
      where: { id: ownerId },
    });
    const create = async (input: object) =>
      (await call('create_book', { title: 'Dune', ...input }))
        .structuredContent;
    expect(await create({ status: 'reading' })).toMatchObject({
      startDate: today(timeZone),
    });
    expect(await create({ status: 'read' })).toMatchObject({
      finishDate: today(timeZone),
    });
    expect(await create({ status: 'reading', startDate: null })).toMatchObject({
      startDate: null,
    });
    expect(await create({ status: 'read', finishDate: null })).toMatchObject({
      finishDate: null,
    });
  });

  it.each([
    [{ title: ' ' }, 'title: title should not be empty'],
    [{ title: 'a', rating: 6 }, 'rating: rating must not be greater than 5'],
    [
      { title: 'a', finishDate: '2026-01-02' },
      'finishDate: Only a book that has been read can have a finish date',
    ],
    [{ title: 'a', areaIds: [UNKNOWN_ID] }, 'areaIds: Area not found'],
  ])('explains why it cannot create a book', async (input, reason) => {
    const { isError, content } = await call('create_book', input);
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(reason);
    expect((await listBooks()).total).toBe(0);
  });

  it("changes a book's status, and nothing else", async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date() });
    const { timeZone } = await app.prisma.user.findUniqueOrThrow({
      where: { id: ownerId },
    });
    const home = await createArea({ name: 'Home' });
    const kept = { title: 'Dune', author: 'Frank Herbert', rating: 4 };
    const { id } = await createBook({
      ...kept,
      description: 'Sand',
      areaIds: [home.id],
    });
    await app.prisma.event.deleteMany();
    const update = async (input: object) =>
      (await call('update_book_status', { id, ...input })).structuredContent;

    const reading = await update({
      status: 'reading',
      startDate: '2026-01-02',
    });
    expect(reading).toMatchObject({
      ...kept,
      areas: ['Home'],
      status: 'reading',
      startDate: '2026-01-02',
      finishDate: null,
    });
    expect(Object.keys(reading as object)).toEqual(BOOK_FIELDS);
    expect(await update({ status: 'read' })).toMatchObject({
      ...kept,
      startDate: '2026-01-02',
      finishDate: today(timeZone),
    });
    expect(
      await update({ status: 'read', finishDate: '2026-01-03' }),
    ).toMatchObject({ finishDate: '2026-01-03' });
    expect(await update({ status: 'read', finishDate: null })).toMatchObject({
      finishDate: null,
    });
    expect((await listBooks()).books).toMatchObject([
      { ...kept, description: 'Sand', areas: ['Home'] },
    ]);
    const updated = { name: 'book.updated', source: 'claude', itemId: id };
    expect(
      await app.prisma.event.findMany({ where: { name: 'book.updated' } }),
    ).toMatchObject([updated, updated, updated, updated]);
  });

  it.each([
    [{ status: 'finished' }, 'Invalid arguments'],
    [{ status: 'read', rating: 5 }, 'Invalid arguments'],
    [{ finishDate: '2026-01-02' }, 'Invalid arguments'],
    [
      { status: 'reading', finishDate: '2026-01-02' },
      'finishDate: Only a book that has been read can have a finish date',
    ],
    [
      { status: 'read', startDate: '2026-01-03', finishDate: '2026-01-02' },
      'finishDate: The finish date is before the start date',
    ],
  ])("explains why it cannot change a book's status", async (input, reason) => {
    const { id } = await createBook({ title: 'Dune' });
    const { isError, content } = await call('update_book_status', {
      id,
      ...input,
    });
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(reason);
    expect((await listBooks()).books).toMatchObject([
      { status: 'want_to_read', startDate: null, finishDate: null },
    ]);
  });

  it("cannot change the status of someone else's book", async () => {
    for (const id of [UNKNOWN_ID, app.others.books]) {
      expect(
        await call('update_book_status', { id, status: 'read' }),
      ).toMatchObject({
        isError: true,
        content: [{ type: 'text', text: 'Book not found' }],
      });
    }
    expect(
      await app.prisma.book.findUniqueOrThrow({
        where: { id: app.others.books },
      }),
    ).toMatchObject({ status: 'want_to_read' });
  });

  it('records which books Claude read, without their text', async () => {
    const { id } = await createBook({ title: 'Private' });
    await app.prisma.event.deleteMany();
    await call('list_books', { view: 'want_to_read' });
    await call('get_book', { id });
    await call('get_book', { id: UNKNOWN_ID });
    const events = await app.prisma.event.findMany({
      orderBy: { id: 'asc' },
      select: { name: true, itemType: true, itemId: true, data: true },
    });
    expect(events).toEqual([
      {
        name: 'claude.books_listed',
        itemType: null,
        itemId: null,
        data: {
          view: 'want_to_read',
          areaId: null,
          limit: 50,
          offset: 0,
          returnedCount: 1,
          totalCount: 1,
        },
      },
      { name: 'claude.book_opened', itemType: 'book', itemId: id, data: {} },
    ]);
  });

  const createBirthday = async (input: object) => {
    const { body } = await app.send('post', '/birthdays', input).expect(201);
    return body as { id: string };
  };

  async function listBirthdays(args?: Record<string, unknown>) {
    const { structuredContent } = await call('list_birthdays', args);
    return structuredContent as {
      birthdays: Record<string, unknown>[];
      total: number;
    };
  }

  it('shows only the approved fields of birthdays', async () => {
    const { id } = await createBirthday({ name: 'Ada', day: 3, month: 7 });
    const { birthdays } = await listBirthdays();
    expect(birthdays).toMatchObject([
      { id, name: 'Ada', day: 3, month: 7, year: null, nextAge: null },
    ]);
    expect(birthdays.map((birthday) => Object.keys(birthday))).toEqual([
      BIRTHDAY_FIELDS,
    ]);
  });

  it('lists the birthdays that it is asked for, the soonest first', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date() });
    const [year, month, day] = today('Europe/London').split('-').map(Number);
    const old = await createBirthday({ name: 'Old', day: 1, month: 1 });
    await app.send('post', `/birthdays/${old.id}/archive`).expect(200);
    await createBirthday({ name: 'Today', day, month, year });
    // Already past this month, or tomorrow if this is the 1st.
    const later = day === 1 ? { day: 2, month } : { day: 1, month };
    await createBirthday({ name: 'Later', ...later });
    const find = async (args?: Record<string, unknown>) =>
      (await listBirthdays(args)).birthdays.map(({ name }) => name);
    expect(await find()).toEqual(['Today', 'Later']);
    expect(await find({ view: 'archived' })).toEqual(['Old']);
    expect(await listBirthdays({ limit: 1, offset: 1 })).toMatchObject({
      birthdays: [{ name: 'Later' }],
      total: 2,
    });
  });

  it('creates a birthday', async () => {
    const { structuredContent } = await call('create_birthday', {
      name: ' Ada ',
      day: 29,
      month: 2,
      year: 1992,
    });
    expect(structuredContent).toMatchObject({
      name: 'Ada',
      day: 29,
      month: 2,
      year: 1992,
    });
    expect(Object.keys(structuredContent as object)).toEqual(BIRTHDAY_FIELDS);
    expect(
      await app.prisma.event.findMany({ where: { itemType: 'birthday' } }),
    ).toMatchObject([{ name: 'birthday.created', source: 'claude' }]);
  });

  it.each([
    [{ name: ' ', day: 3, month: 7 }, 'name: '],
    [{ name: 'Ada', day: 30, month: 2 }, 'day: This date does not exist'],
    [{ name: 'Ada', day: 3, month: 7, year: 90 }, 'year: '],
  ])('explains why it cannot create the birthday %j', async (input, text) => {
    const { isError, content } = await call('create_birthday', input);
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(text);
  });

  it('changes only the given fields of a birthday', async () => {
    const { id } = await createBirthday({
      name: 'Ada',
      day: 29,
      month: 2,
      year: 1992,
    });
    await app.prisma.event.deleteMany();
    const update = async (input: object) =>
      (await call('update_birthday', { id, ...input })).structuredContent;

    const renamed = await update({ name: ' Ada Lovelace ' });
    expect(renamed).toMatchObject({
      id,
      name: 'Ada Lovelace',
      day: 29,
      month: 2,
      year: 1992,
    });
    expect(Object.keys(renamed as object)).toEqual(BIRTHDAY_FIELDS);
    expect(await update({ day: 3, month: 7 })).toMatchObject({
      day: 3,
      month: 7,
      year: 1992,
    });
    expect(await update({ year: null })).toMatchObject({
      year: null,
      nextAge: null,
    });
    expect((await listBirthdays()).birthdays).toMatchObject([
      { id, name: 'Ada Lovelace', day: 3, month: 7, year: null },
    ]);
    const updated = { name: 'birthday.updated', source: 'claude', itemId: id };
    expect(
      await app.prisma.event.findMany({ orderBy: { id: 'asc' } }),
    ).toMatchObject([
      updated,
      updated,
      updated,
      { name: 'claude.birthdays_listed' },
    ]);
  });

  it.each([
    [{ name: ' ' }, 'name: '],
    [{ name: null }, 'Invalid arguments'],
    [{ month: 2 }, 'day: This date does not exist'],
    [{ year: 90 }, 'year: '],
    [{ archivedAt: null }, 'Invalid arguments'],
  ])('explains why it cannot make the change %j', async (input, text) => {
    const { id } = await createBirthday({ name: 'Ada', day: 30, month: 7 });
    const { isError, content } = await call('update_birthday', {
      id,
      ...input,
    });
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain(text);
    expect((await listBirthdays()).birthdays).toMatchObject([
      { name: 'Ada', day: 30, month: 7, year: null },
    ]);
  });

  it("cannot change someone else's birthday", async () => {
    for (const id of [UNKNOWN_ID, app.others.birthdays]) {
      expect(
        await call('update_birthday', { id, name: 'Changed' }),
      ).toMatchObject({
        isError: true,
        content: [{ type: 'text', text: 'Birthday not found' }],
      });
    }
    const { name } = await app.prisma.birthday.findUniqueOrThrow({
      where: { id: app.others.birthdays },
    });
    expect(name).not.toBe('Changed');
  });

  it('records which birthdays Claude read, without their names', async () => {
    await createBirthday({ name: 'Private', day: 3, month: 7 });
    await app.prisma.event.deleteMany();
    await call('list_birthdays');
    const events = await app.prisma.event.findMany({
      select: { name: true, itemType: true, data: true },
    });
    expect(events).toEqual([
      {
        name: 'claude.birthdays_listed',
        itemType: null,
        data: {
          view: 'active',
          limit: 50,
          offset: 0,
          returnedCount: 1,
          totalCount: 1,
        },
      },
    ]);
  });

  it('searches every kind of item, showing only the approved fields', async () => {
    const areaId = (await createArea({ name: 'Paint area' })).id;
    const projectId = (
      await createProject({ name: 'Paint project', areaId, status: 'done' })
    ).id;
    await createTask({ title: 'Paint task', projectId });
    await createBook({ title: 'Paint book', author: 'Ann', areaIds: [areaId] });
    const note = await createNote({
      title: 'Colours',
      description: 'Blue **paint**',
    });
    await app.send('post', `/notes/${note.id}/archive`).expect(200);

    await createBirthday({ name: 'Paint fan', day: 3, month: 7 });

    const { structuredContent } = await call('search', { text: 'PAINT' });
    const found = structuredContent as { results: object[] };
    expect(found).toMatchObject({
      results: [
        {
          type: 'birthday',
          title: 'Paint fan',
          birthday: { day: 3, month: 7, year: null },
        },
        { type: 'book', author: 'Ann', areas: ['Paint area'] },
        { type: 'task', project: 'Paint project', areas: ['Paint area'] },
        { type: 'project', title: 'Paint project', outcome: 'done' },
        { type: 'area', id: areaId, excerpt: null, archivedAt: null },
        {
          type: 'note',
          id: note.id,
          excerpt: 'Blue paint',
          archivedAt: expect.any(String) as string,
        },
      ],
      total: 6,
      isFuzzy: false,
    });
    for (const result of found.results) {
      expect(Object.keys(result)).toEqual([
        'type',
        'id',
        'title',
        'author',
        'project',
        'areas',
        'outcome',
        'birthday',
        'archivedAt',
        'excerpt',
      ]);
    }
  });

  it('neither finds nor shows the names of attachments', async () => {
    const note = await createNote({ title: 'Kitchen', description: 'Fitted' });
    const { userId } = await app.prisma.note.findUniqueOrThrow({
      where: { id: note.id },
    });
    await app.prisma.attachment.create({
      data: {
        id: randomUUID(),
        userId,
        noteId: note.id,
        fileKey: randomUUID(),
        name: 'Boiler.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1,
      },
    });
    for (const text of ['boiler', 'kitchen boiler']) {
      const { structuredContent } = await call('search', { text });
      expect(structuredContent).toMatchObject({ results: [], total: 0 });
    }
    const found = await call('search', { text: 'fitted' });
    expect(found.structuredContent).toMatchObject({ total: 1 });
    expect(JSON.stringify(found)).not.toContain('Boiler');
  });

  it('never shows covers', async () => {
    const note = await createNote({ title: 'Kitchen' });
    const area = await createArea({ name: 'Home' });
    const project = await createProject({ name: 'House' });
    const { userId } = await app.prisma.note.findUniqueOrThrow({
      where: { id: note.id },
    });
    const ids = { noteId: note.id, areaId: area.id, projectId: project.id };
    await app.prisma.cover.createMany({
      data: Object.entries(ids).map(([column, itemId]) => ({
        id: randomUUID(),
        userId,
        [column]: itemId,
        fileKey: randomUUID(),
        width: 1,
        height: 1,
        sizeBytes: 1,
      })),
    });
    for (const [name, input] of [
      ['get_note', { id: note.id }],
      ['get_area', { id: area.id }],
      ['get_project', { id: project.id }],
      ['list_notes', {}],
      ['list_areas', {}],
      ['list_projects', {}],
    ] as const) {
      const result = await call(name, input);
      expect(result.isError).toBeFalsy();
      expect(JSON.stringify(result)).not.toContain('cover');
    }
  });

  it('says when a search only finds similar spellings', async () => {
    await createBook({ title: 'Dune', author: 'Frank Herbert' });
    const { structuredContent } = await call('search', { text: 'Herbret' });
    expect(structuredContent).toMatchObject({
      results: [{ title: 'Dune' }],
      isFuzzy: true,
    });
  });

  it.each([
    ['blank', '  '],
    ['too long', 'a'.repeat(201)],
  ])('explains why it cannot search for text that is %s', async (_, text) => {
    const { isError, content } = await call('search', { text });
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain('text: text ');
  });

  it('records each page of a search, without its text', async () => {
    for (const title of ['Private 1', 'Private 2']) await createTask({ title });
    await app.prisma.event.deleteMany();
    await call('search', { text: 'Private', limit: 1 });
    await call('search', { text: 'Private', limit: 1, offset: 1 });
    const events = await app.prisma.event.findMany({
      orderBy: { id: 'asc' },
      select: { name: true, source: true, data: true },
    });
    const page = { limit: 1, returnedCount: 1, totalCount: 2, isFuzzy: false };
    expect(events).toEqual([
      {
        name: 'search.performed',
        source: 'claude',
        data: { textLength: 7, wordCount: 1, resultCount: 2, isFuzzy: false },
      },
      {
        name: 'claude.search_results_listed',
        source: 'claude',
        data: { ...page, offset: 0 },
      },
      {
        name: 'claude.search_results_listed',
        source: 'claude',
        data: { ...page, offset: 1 },
      },
    ]);
  });

  it('logs an unexpected error without telling Claude about it', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    vi.spyOn(app.prisma.task, 'findUnique').mockImplementationOnce(() => {
      throw new Error('Internal detail');
    });
    const result = await call('get_task', { id: UNKNOWN_ID });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result)).not.toContain('Internal detail');
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('Internal detail'),
    );
  });
});
