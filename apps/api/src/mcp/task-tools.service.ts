import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { CurrentSession } from '../auth/auth.guard.js';
import { createValidationPipe } from '../errors/validation.js';
import { EventsService } from '../events/events.service.js';
import { TaskAction, TaskPriority } from '../generated/prisma/enums.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTask, type ListTasks, type Task } from '../tasks/task.dto.js';
import { TasksService } from '../tasks/tasks.service.js';
import {
  listedTaskSchema,
  openedTaskSchema,
  toListedTask,
  toOpenedTask,
  type Names,
} from './mcp-task.js';
import { answer } from './answer.js';
import {
  claudeTaskOpenedEvent,
  claudeTasksListedEvent,
} from './claude-events.js';

const LIMIT_MAX = 50;

/** Which tasks Claude can ask for, and how the API finds them. */
const views = {
  unfinished: { view: 'active', status: ['not_started', 'in_progress'] },
  inbox: { view: 'inbox' },
  next: { view: 'next' },
  waiting: { view: 'waiting' },
  scheduled: { view: 'scheduled' },
  someday: { view: 'someday' },
  completed: { view: 'completed' },
  archived: { view: 'archived' },
} satisfies Record<string, ListTasks>;

/** The tools that let Claude read and create tasks. */
@Injectable()
export class TaskTools {
  private readonly validation = createValidationPipe();

  constructor(
    private readonly tasks: TasksService,
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /** Adds the allowed tools to a server that only answers this user. */
  register(
    server: McpServer,
    session: CurrentSession,
    permissions: Permission[],
  ) {
    if (permissions.includes(Permission.readTasks)) {
      this.registerReading(server, session);
    }
    if (permissions.includes(Permission.createTasks)) {
      this.registerCreating(server, session);
    }
  }

  private registerReading(server: McpServer, { userId, user }: CurrentSession) {
    server.registerTool(
      'list_tasks',
      {
        title: 'List tasks',
        description:
          "Lists the user's tasks, without their descriptions. Use get_task to read one in full. Returns one page at a time, with the total number that match.",
        inputSchema: z.strictObject({
          view: z
            .enum(Object.keys(views) as (keyof typeof views)[])
            .default('unfinished')
            .describe(
              'unfinished: every open task, newest first. inbox, next, waiting, scheduled and someday: the open tasks in that list. next also has scheduled tasks that are due, and puts high priority first. completed: done or not doing, latest first. archived: put away.',
            ),
          limit: z.int().min(1).max(LIMIT_MAX).default(LIMIT_MAX),
          offset: z
            .int()
            .min(0)
            .max(1_000_000)
            .default(0)
            .describe('How many tasks to skip, to get the next page'),
        }),
        outputSchema: z.strictObject({
          tasks: z.array(listedTaskSchema),
          total: z.int().describe('How many tasks match, on every page'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ view, limit, offset }) =>
        answer(async () => {
          const query = { ...views[view], limit, offset };
          const { items, total } = await this.tasks.list(
            userId,
            user.timeZone,
            query,
          );
          const names = await this.findNames(userId, items);
          await this.events.record(
            this.prisma,
            userId,
            claudeTasksListedEvent({
              view,
              limit,
              offset,
              returnedCount: items.length,
              totalCount: total,
            }),
          );
          return {
            tasks: items.map((task) => toListedTask(task, names)),
            total,
          };
        }),
    );

    server.registerTool(
      'get_task',
      {
        title: 'Get a task',
        description:
          "Gets one of the user's tasks in full, including its description.",
        inputSchema: z.strictObject({
          id: z.guid().describe('The ID from list_tasks'),
        }),
        outputSchema: openedTaskSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ id }) =>
        answer(async () => {
          const task = await this.tasks.get(userId, id);
          const names = await this.findNames(userId, [task]);
          const event = claudeTaskOpenedEvent(id);
          await this.events.record(this.prisma, userId, event);
          return toOpenedTask(task, names);
        }),
    );
  }

  private registerCreating(server: McpServer, { userId }: CurrentSession) {
    server.registerTool(
      'create_task',
      {
        title: 'Create a task',
        description:
          'Creates a task for the user, and returns it. It cannot be put in a project or an area.',
        // Only the shape. `CreateTask` has the limits, as for other clients.
        inputSchema: z.strictObject({
          title: z.string().describe('Up to 500 characters of plain text'),
          description: z
            .string()
            .optional()
            .describe(
              'Details that do not fit in the title. Markdown, limited to headings, bold, italic, strikethrough, inline code, links, nested lists, checklists, quotes and code blocks',
            ),
          action: z
            .enum(TaskAction)
            .default('inbox')
            .describe(
              'The list to put it in. inbox unless the user names another list or asks to schedule the task. A due date alone does not mean scheduled, so a reminder with a date stays in the inbox. scheduled needs a due date: if the user gave none, ask them for it before creating the task',
            ),
          priority: z
            .enum(TaskPriority)
            .optional()
            .describe('Only if the user gives one'),
          dueDate: z
            .string()
            .optional()
            .describe('YYYY-MM-DD. Only if the user gives one'),
        }),
        outputSchema: openedTaskSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
        // The owner approves each new task for now. Claude Code then always
        // asks, even in auto mode. Other Claude apps may ignore this.
        _meta: { 'anthropic/requiresUserInteraction': true },
      },
      (input) =>
        answer(async () => {
          const task = await this.tasks.create(
            userId,
            await this.validate(input),
          );
          return toOpenedTask(task, await this.findNames(userId, [task]));
        }),
    );
  }

  /** Applies the same checks as a request to create a task. */
  private async validate(input: object): Promise<CreateTask> {
    return (await this.validation.transform(input, {
      type: 'body',
      metatype: CreateTask,
    })) as CreateTask;
  }

  /** Finds the names of the projects and areas that the tasks are in. */
  private async findNames(userId: string, tasks: Task[]): Promise<Names> {
    const idsOf = (key: 'projectId' | 'areaId') => [
      ...new Set(tasks.flatMap((task) => task[key] ?? [])),
    ];
    const select = { id: true, name: true };
    const [projects, areas] = await Promise.all([
      this.prisma.project.findMany({
        where: { userId, id: { in: idsOf('projectId') } },
        select,
      }),
      this.prisma.area.findMany({
        where: { userId, id: { in: idsOf('areaId') } },
        select,
      }),
    ]);
    return new Map(
      [...projects, ...areas].map(({ id, name }) => [id, name] as const),
    );
  }
}
