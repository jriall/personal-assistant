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

  const send = (method: 'get' | 'post') =>
    app.sendSignedOut(method, '/mcp').auth(token, { type: 'bearer' });

  it('tells apps that are not connected how to connect', () =>
    app
      .sendSignedOut('post', '/mcp')
      .expect(401)
      .expect(
        'WWW-Authenticate',
        'Bearer resource_metadata="http://localhost:3000/api/.well-known/oauth-protected-resource/mcp", scope="tasks:read tasks:create"',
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
    ]);
  });

  it('has Claude Code ask before every new task', async () => {
    const { tools } = await client.listTools();
    const always = tools.filter(
      ({ _meta }) => _meta?.['anthropic/requiresUserInteraction'] === true,
    );
    expect(always.map(({ name }) => name)).toEqual(['create_task']);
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
  ])('%s rejects %j', async (name, args) => {
    const { isError, content } = await call(name, args);
    expect(isError).toBe(true);
    expect(JSON.stringify(content)).toContain('Invalid arguments');
  });

  it.each([
    ['is missing', () => UNKNOWN_ID],
    ['belongs to someone else', () => app.others.tasks],
  ])('says so when a task %s', async (_, id) => {
    expect(await call('get_task', { id: id() })).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: 'Task not found' }],
    });
  });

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

  it.each([
    [{ title: ' ' }, 'title: title should not be empty'],
    [{ title: 'a'.repeat(501) }, 'title: title must be shorter'],
    [{ title: 'a', dueDate: '2026-02-30' }, 'dueDate: dueDate must be a date'],
    [
      { title: 'a', action: 'scheduled' },
      'dueDate: A scheduled task must have a due date',
    ],
    [{ title: 'a', projectId: UNKNOWN_ID }, 'projectId'],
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
      { view: 'inbox', limit: 10, offset: 0, returnedCount: 1, totalCount: 1 },
      {},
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
