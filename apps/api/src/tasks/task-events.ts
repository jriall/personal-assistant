import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { Task } from '../generated/prisma/client.js';
import { fromDatabaseDate } from '../dates/database-date.js';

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
  // The rest are only for an occurrence of a recurring task.
  recurringTaskId: string | null;
  occurrence: number | null;
  scheduledOn: string | null;
  finishedOn: string | null;
  withdrawnAt: Date | null;
}

export interface TaskCreatedEvent extends BaseEvent {
  name: 'task.created';
  data: { state: TaskState };
}

export interface TaskUpdatedEvent extends BaseEvent {
  name: 'task.updated';
  data: { changes: Changes<TaskState>; state: TaskState };
}

export interface TaskArchivedEvent extends BaseEvent {
  name: 'task.archived';
  data: {
    changes: { archivedAt: { from: null; to: Date | null } };
    state: TaskState;
  };
}

export interface TaskRestoredEvent extends BaseEvent {
  name: 'task.restored';
  data: {
    changes: { archivedAt: { from: Date | null; to: null } };
    state: TaskState;
  };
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
  recurringTaskId: task.recurringTaskId,
  occurrence: task.occurrence,
  scheduledOn: task.scheduledOn && fromDatabaseDate(task.scheduledOn),
  finishedOn: task.finishedOn && fromDatabaseDate(task.finishedOn),
  withdrawnAt: task.withdrawnAt,
});

/** The text behind each length, which is only compared and never recorded. */
const toText = (task: TaskRow) => ({
  titleLength: task.title,
  descriptionLength: task.description,
});

const about = (task: TaskRow) => ({
  item: { type: 'task' as const, id: task.id },
});

export const taskCreatedEvent = (task: TaskRow): TaskCreatedEvent => ({
  name: 'task.created',
  ...about(task),
  data: { state: toState(task) },
});

export const taskUpdatedEvent = (
  before: TaskRow,
  after: TaskRow,
): TaskUpdatedEvent => ({
  name: 'task.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, toText),
    state: toState(after),
  },
});

export const taskArchivedEvent = (task: TaskRow): TaskArchivedEvent => ({
  name: 'task.archived',
  ...about(task),
  data: {
    changes: { archivedAt: { from: null, to: task.archivedAt } },
    state: toState(task),
  },
});

export const taskRestoredEvent = (
  before: TaskRow,
  after: TaskRow,
): TaskRestoredEvent => ({
  name: 'task.restored',
  ...about(after),
  data: {
    changes: { archivedAt: { from: before.archivedAt, to: null } },
    state: toState(after),
  },
});
