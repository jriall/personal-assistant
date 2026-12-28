import { z } from 'zod';
import {
  TaskAction,
  TaskPriority,
  TaskStatus,
} from '../generated/prisma/enums.js';
import type { Task } from '../tasks/task.dto.js';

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

export type ListedTask = z.infer<typeof listedTaskSchema>;
export type OpenedTask = z.infer<typeof openedTaskSchema>;

/** Names of projects and areas by their IDs. */
export type Names = ReadonlyMap<string, string>;

const nameOf = (names: Names, id: string | null) =>
  id === null ? null : (names.get(id) ?? null);

// Both copy each field by name, so that a new one is not included by default.

export const toListedTask = (task: Task, names: Names): ListedTask => ({
  id: task.id,
  title: task.title,
  action: task.action,
  status: task.status,
  priority: task.priority,
  dueDate: task.dueDate,
  project: nameOf(names, task.projectId),
  area: nameOf(names, task.areaId),
  completedAt: task.completedAt?.toISOString() ?? null,
  archivedAt: task.archivedAt?.toISOString() ?? null,
  createdAt: task.createdAt.toISOString(),
  updatedAt: task.updatedAt.toISOString(),
});

export const toOpenedTask = (task: Task, names: Names): OpenedTask => ({
  ...toListedTask(task, names),
  description: task.description,
});
