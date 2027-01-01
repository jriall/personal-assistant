import { z } from 'zod';
import {
  RepeatFrom,
  RepeatUnit,
  TaskAction,
  TaskPriority,
  TaskStatus,
} from '../generated/prisma/enums.js';
import type { Schedule } from '../recurring-tasks/schedule.dto.js';
import type { Task } from '../tasks/task.dto.js';
import { nameOf, type Names } from './names.service.js';

/**
 * Everything that Claude can see about a task in a list. Whatever is here is
 * sent to Anthropic, so the owner must approve each field before it is added.
 */
export const listedTaskSchema = z.strictObject({
  id: z.string(),
  title: z.string(),
  action: z.enum(TaskAction).describe('The list it sits in'),
  status: z.enum(TaskStatus).describe('Its progress'),
  priority: z.enum(TaskPriority).nullable(),
  dueDate: z.string().nullable().describe('YYYY-MM-DD'),
  project: z.string().nullable().describe('Name of its project'),
  area: z
    .string()
    .nullable()
    .describe("Name of its area, which is its project's if it has one"),
  repeats: z
    .strictObject({
      repeatFrom: z
        .enum(RepeatFrom)
        .describe(
          'schedule: on set dates. completion: counting from when the last one was finished',
        ),
      every: z.int(),
      unit: z.enum(RepeatUnit),
    })
    .nullable()
    .describe('How often it repeats, such as every 3 months, if it does'),
  completedAt: z
    .string()
    .nullable()
    .describe('When it became done or not_doing'),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** The same, for a task that is opened on its own. */
export const openedTaskSchema = listedTaskSchema.extend({
  description: z.string().nullable().describe('Markdown'),
});

/** The same, for a task that Claude has just created. */
export const createdTaskSchema = openedTaskSchema.extend({
  areaWasSuggested: z
    .boolean()
    .describe(
      'True if the app chose the area from the title. Then tell the user which area it chose, so that they can correct it',
    ),
});

export type ListedTask = z.infer<typeof listedTaskSchema>;
export type OpenedTask = z.infer<typeof openedTaskSchema>;
export type CreatedTask = z.infer<typeof createdTaskSchema>;

// These copy each field by name, so that a new one is not included by default.

const toRepeats = ({ repeatFrom, every, unit }: Schedule) => ({
  repeatFrom,
  every,
  unit,
});

export const toListedTask = (task: Task, names: Names): ListedTask => ({
  id: task.id,
  title: task.title,
  action: task.action,
  status: task.status,
  priority: task.priority,
  dueDate: task.dueDate,
  project: nameOf(names, task.projectId),
  area: nameOf(names, task.areaId),
  repeats: task.recurrence && toRepeats(task.recurrence.schedule),
  completedAt: task.completedAt?.toISOString() ?? null,
  archivedAt: task.archivedAt?.toISOString() ?? null,
  createdAt: task.createdAt.toISOString(),
  updatedAt: task.updatedAt.toISOString(),
});

export const toOpenedTask = (task: Task, names: Names): OpenedTask => ({
  ...toListedTask(task, names),
  description: task.description,
});

export const toCreatedTask = (
  task: Task,
  names: Names,
  areaWasSuggested: boolean,
): CreatedTask => ({ ...toOpenedTask(task, names), areaWasSuggested });
