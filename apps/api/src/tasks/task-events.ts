import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { Task } from '../generated/prisma/client.js';
import { fromDatabaseDate } from '../validation/date.js';

/** What events say about a task. */
interface TaskState {
  titleLength: number;
  descriptionLength: number;
  action: Task['action'];
  status: Task['status'];
  priority: Task['priority'];
  dueDate: string | null;
  projectId: string | null;
  areaId: string | null; // empty in a project, whose own events say its area
  completedAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
}

export interface TaskCreated extends BaseEvent {
  name: 'task.created';
  data: { state: TaskState };
}

export interface TaskChanged extends BaseEvent {
  name: 'task.updated' | 'task.archived' | 'task.restored';
  data: { changes: Changes<TaskState>; state: TaskState };
}

type TaskRow = Omit<Task, 'userId'>;

const toState = (task: TaskRow): TaskState => ({
  titleLength: lengthOf(task.title),
  descriptionLength: lengthOf(task.description),
  action: task.action,
  status: task.status,
  priority: task.priority,
  dueDate: task.dueDate && fromDatabaseDate(task.dueDate),
  projectId: task.projectId,
  areaId: task.areaId,
  completedAt: task.completedAt,
  archivedAt: task.archivedAt,
  createdAt: task.createdAt,
});

export const taskCreated = (task: TaskRow): TaskCreated => ({
  name: 'task.created',
  itemType: 'task',
  itemId: task.id,
  data: { state: toState(task) },
});

export const taskChanged = (
  name: TaskChanged['name'],
  before: TaskRow,
  after: TaskRow,
): TaskChanged => ({
  name,
  itemType: 'task',
  itemId: after.id,
  data: { changes: findChanges(before, after, toState), state: toState(after) },
});
