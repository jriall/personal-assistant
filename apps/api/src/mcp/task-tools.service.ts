import { Injectable } from '@nestjs/common';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { AreaSuggestionsService } from '../area-suggestions/area-suggestions.service.js';
import type { CurrentSession } from '../auth/auth.guard.js';
import { EventsService } from '../events/events.service.js';
import {
  TaskAction,
  TaskPriority,
  TaskStatus,
} from '../generated/prisma/enums.js';
import { Permission } from '../oauth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  AddToDescription,
  CreateTask,
  type ListTasks,
  UpdateTask,
} from '../tasks/task.dto.js';
import { TasksService } from '../tasks/tasks.service.js';
import {
  createdTaskSchema,
  listedTaskSchema,
  openedTaskSchema,
  toCreatedTask,
  toListedTask,
  toOpenedTask,
} from './mcp-task.js';
import { answer } from './answer.js';
import {
  claudeTaskOpenedEvent,
  claudeTasksListedEvent,
} from './claude-events.js';
import { MARKDOWN_FORMATS } from './markdown-input.js';
import { NamesService } from './names.service.js';
import { pageInput } from './page-input.js';
import { validateInput } from '../errors/validate-input.js';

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

/** The tools that let Claude read, create and change tasks. */
@Injectable()
export class TaskTools {
  constructor(
    private readonly tasks: TasksService,
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly names: NamesService,
    private readonly areaSuggestions: AreaSuggestionsService,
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
    // It returns the task, so Claude must also be able to read it.
    if (
      permissions.includes(Permission.updateTasks) &&
      permissions.includes(Permission.readTasks)
    ) {
      this.registerUpdating(server, session);
    }
    if (
      permissions.includes(Permission.addToTaskDescriptions) &&
      permissions.includes(Permission.readTasks)
    ) {
      this.registerAddingToDescriptions(server, session);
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
          projectId: z
            .guid()
            .optional()
            .describe('Only tasks in this project. The ID from list_projects'),
          areaId: z
            .guid()
            .optional()
            .describe(
              'Only tasks in this area, including those in its projects. The ID from list_areas',
            ),
          ...pageInput,
        }),
        outputSchema: z.strictObject({
          tasks: z.array(listedTaskSchema),
          total: z.int().describe('How many tasks match, on every page'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      ({ view, projectId, areaId, limit, offset }) =>
        answer(async () => {
          const query = { ...views[view], projectId, areaId, limit, offset };
          const { items, total } = await this.tasks.list(
            userId,
            user.timeZone,
            query,
          );
          const names = await this.names.find(userId, items);
          await this.events.record(
            this.prisma,
            userId,
            claudeTasksListedEvent({
              view,
              projectId: projectId ?? null,
              areaId: areaId ?? null,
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
          const names = await this.names.find(userId, [task]);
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
          'Creates a task for the user, and returns it. If no project or area is given, the app may choose an area from the title. areaWasSuggested is then true, and you must name the area in a few words, such as “Filed under Health.” Do not say that the app chose it or offer to change it. It cannot make a task repeat: if the user asks for that, tell them to set it up in the app.',
        // Only the shape. `CreateTask` has the limits, as for other clients.
        inputSchema: z.strictObject({
          title: z.string().describe('Up to 500 characters of plain text'),
          description: z
            .string()
            .optional()
            .describe(
              `Details that do not fit in the title. ${MARKDOWN_FORMATS}`,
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
          projectId: z
            .string()
            .optional()
            .describe(
              'The project to put it in. The ID from list_projects. Only if the user names one',
            ),
          areaId: z
            .string()
            .nullable()
            .optional()
            .describe(
              "The area to put it in. The ID from list_areas. Only if the user names one, and never with a project, because the task takes the project's area. Null only if the user says that it should have no area. Otherwise leave it out, and the app may choose one",
            ),
        }),
        outputSchema: createdTaskSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      (given) =>
        answer(async () => {
          const { input, wasSuggested } = await this.areaSuggestions.fillIn(
            userId,
            await validateInput(CreateTask, given),
          );
          const task = await this.tasks.create(userId, input);
          const names = await this.names.find(userId, [task]);
          return toCreatedTask(task, names, wasSuggested);
        }),
    );
  }

  private registerUpdating(
    server: McpServer,
    { userId, user }: CurrentSession,
  ) {
    server.registerTool(
      'update_task',
      {
        title: 'Change a task',
        description:
          "Changes one of the user's tasks, such as its due date, or finishes it, and returns it without its description. Anything left out stays as it is, so give only what the user asked to change. If the task repeats, this changes only the current one, not its schedule or the ones after it. It cannot archive or restore a task, or change what its description already says: if the user asks for that, tell them to do it in the app. Tasks cannot be deleted, even in the app: if the user asks for that, tell them that they can archive it there instead.",
        // Only the shape. `UpdateTask` has the limits, as for other clients.
        // It leaves out the description, which Claude may only add to.
        inputSchema: z.strictObject({
          id: z
            .guid()
            .describe(
              'The ID from list_tasks or search. If more than one task could be meant, ask the user which',
            ),
          title: z
            .string()
            .optional()
            .describe('Up to 500 characters of plain text'),
          action: z
            .enum(TaskAction)
            .optional()
            .describe(
              'The list to move it to. Only if the user names another list or asks to schedule the task: a new due date alone does not move it. scheduled needs a due date: if the task has none and the user gave none, ask them for it first',
            ),
          status: z
            .enum(TaskStatus)
            .optional()
            .describe(
              'not_doing is a decision not to do it. For a task that repeats, done and not_doing also bring up the next one, and changing back from them hides that again',
            ),
          priority: z
            .enum(TaskPriority)
            .nullable()
            .optional()
            .describe('Null removes it'),
          dueDate: z
            .string()
            .nullable()
            .optional()
            .describe(
              'YYYY-MM-DD. Null removes it, which a task in the scheduled list does not allow',
            ),
          projectId: z
            .string()
            .nullable()
            .optional()
            .describe(
              "The project to move it to. The ID from list_projects. The task then takes the project's area instead of its own. Null takes it out of its project, which leaves it without an area unless one is given",
            ),
          areaId: z
            .string()
            .nullable()
            .optional()
            .describe(
              'The area to move it to. The ID from list_areas. Not allowed while the task is in a project. Null removes it',
            ),
          finishedOn: z
            .string()
            .optional()
            .describe(
              'YYYY-MM-DD. Only for a task that repeats and is done or not_doing, or becomes so now: the day that it was really done or skipped. Today if left out when finishing it, so give it if the user says that it was earlier',
            ),
        }),
        outputSchema: listedTaskSchema,
        annotations: {
          readOnlyHint: false,
          // It replaces what was saved.
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      ({ id, ...input }) =>
        answer(async () => {
          const task = await this.tasks.update(
            userId,
            user.timeZone,
            id,
            await validateInput(UpdateTask, input),
          );
          return toListedTask(task, await this.names.find(userId, [task]));
        }),
    );
  }

  private registerAddingToDescriptions(
    server: McpServer,
    { userId, user }: CurrentSession,
  ) {
    server.registerTool(
      'add_to_task_description',
      {
        title: "Add to a task's description",
        description:
          "Adds text to the end of a task's description, and returns the task without its description. What is already there always stays as it is. The app writes a line above the text that says Claude added it, and when, so do not write one. Use it only when the user asks for something to be added to a task. If the task repeats, this changes only the current one. It cannot change or remove anything in a description: if the user asks for that, tell them to do it in the app.",
        // Only the shape. `AddToDescription` has the limit.
        inputSchema: z.strictObject({
          id: z
            .guid()
            .describe(
              'The ID from list_tasks or search. If more than one task could be meant, ask the user which',
            ),
          text: z
            .string()
            .describe(
              `Only the new text, without what is already there. ${MARKDOWN_FORMATS}`,
            ),
        }),
        outputSchema: listedTaskSchema,
        annotations: {
          readOnlyHint: false,
          destructiveHint: false,
          // Each call adds the text again.
          idempotentHint: false,
          openWorldHint: false,
        },
      },
      ({ id, ...input }) =>
        answer(async () => {
          const task = await this.tasks.addFromClaude(
            userId,
            user.timeZone,
            id,
            await validateInput(AddToDescription, input),
          );
          return toListedTask(task, await this.names.find(userId, [task]));
        }),
    );
  }
}
