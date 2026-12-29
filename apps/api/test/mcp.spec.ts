import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  const createProject = async (input: object) => {
    const { body } = await app.send('post', '/projects', input).expect(201);
    return body as { id: string };
  };

  const createArea = async (input: object) => {
    const { body } = await app.send('post', '/areas', input).expect(201);
    return body as { id: string };
  };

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
        'Bearer resource_metadata="http://localhost:3000/api/.well-known/oauth-protected-resource/mcp", scope="tasks:read tasks:create projects:read areas:read"',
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
      ['list_projects', true],
      ['get_project', true],
      ['list_areas', true],
      ['get_area', true],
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
  ])('%s rejects %j', async (name, args) => {
    const { isError, content } = await call(name, args);
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain('Invalid arguments');
  });

  it.each([
    ['get_task', 'tasks', 'Task not found'],
    ['get_project', 'projects', 'Project not found'],
    ['get_area', 'areas', 'Area not found'],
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
