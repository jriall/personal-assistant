import {
  findChanges,
  lengthOf,
  type BaseEvent,
  type Changes,
} from '../events/event.js';
import type { RecurringTask } from '../generated/prisma/client.js';
import { fromDatabaseDate } from '../dates/database-date.js';

/** What events say about a recurring task. Its occurrences have their own. */
interface RecurringTaskState {
  titleLength: number;
  descriptionLength: number;
  priority: RecurringTask['priority'];
  projectId: string | null;
  areaId: string | null; // empty in a project, whose own events say its area
  repeatFrom: RecurringTask['repeatFrom'];
  repeatEvery: number;
  repeatUnit: RecurringTask['repeatUnit'];
  startsOn: string;
  pausedAt: Date | null;
  archivedAt: Date | null;
  createdAt: Date;
}

export interface RecurringTaskCreatedEvent extends BaseEvent {
  name: 'recurring_task.created';
  data: { state: RecurringTaskState };
}

export interface RecurringTaskUpdatedEvent extends BaseEvent {
  name: 'recurring_task.updated';
  data: { changes: Changes<RecurringTaskState>; state: RecurringTaskState };
}

export interface RecurringTaskPausedEvent extends BaseEvent {
  name: 'recurring_task.paused';
  data: {
    changes: { pausedAt: { from: null; to: Date | null } };
    state: RecurringTaskState;
  };
}

export interface RecurringTaskResumedEvent extends BaseEvent {
  name: 'recurring_task.resumed';
  data: {
    changes: { pausedAt: { from: Date | null; to: null } };
    state: RecurringTaskState;
  };
}

/** It was stopped, so nothing follows its last occurrence. */
export interface RecurringTaskArchivedEvent extends BaseEvent {
  name: 'recurring_task.archived';
  data: {
    changes: { archivedAt: { from: null; to: Date | null } };
    state: RecurringTaskState;
  };
}

export interface RecurringTaskRestoredEvent extends BaseEvent {
  name: 'recurring_task.restored';
  data: {
    changes: { archivedAt: { from: Date | null; to: null } };
    state: RecurringTaskState;
  };
}

type RecurringTaskRow = Omit<RecurringTask, 'userId'>;

const toState = (recurring: RecurringTaskRow): RecurringTaskState => ({
  titleLength: lengthOf(recurring.title),
  descriptionLength: lengthOf(recurring.description),
  priority: recurring.priority,
  projectId: recurring.projectId,
  areaId: recurring.areaId,
  repeatFrom: recurring.repeatFrom,
  repeatEvery: recurring.repeatEvery,
  repeatUnit: recurring.repeatUnit,
  startsOn: fromDatabaseDate(recurring.startsOn),
  pausedAt: recurring.pausedAt,
  archivedAt: recurring.archivedAt,
  createdAt: recurring.createdAt,
});

/** The text behind each length, which is only compared and never recorded. */
const toText = (recurring: RecurringTaskRow) => ({
  titleLength: recurring.title,
  descriptionLength: recurring.description,
});

const about = (recurring: RecurringTaskRow) => ({
  item: { type: 'recurring_task' as const, id: recurring.id },
});

export const recurringTaskCreatedEvent = (
  recurring: RecurringTaskRow,
): RecurringTaskCreatedEvent => ({
  name: 'recurring_task.created',
  ...about(recurring),
  data: { state: toState(recurring) },
});

export const recurringTaskUpdatedEvent = (
  before: RecurringTaskRow,
  after: RecurringTaskRow,
): RecurringTaskUpdatedEvent => ({
  name: 'recurring_task.updated',
  ...about(after),
  data: {
    changes: findChanges(before, after, toState, toText),
    state: toState(after),
  },
});

export const recurringTaskPausedEvent = (
  recurring: RecurringTaskRow,
): RecurringTaskPausedEvent => ({
  name: 'recurring_task.paused',
  ...about(recurring),
  data: {
    changes: { pausedAt: { from: null, to: recurring.pausedAt } },
    state: toState(recurring),
  },
});

export const recurringTaskResumedEvent = (
  before: RecurringTaskRow,
  after: RecurringTaskRow,
): RecurringTaskResumedEvent => ({
  name: 'recurring_task.resumed',
  ...about(after),
  data: {
    changes: { pausedAt: { from: before.pausedAt, to: null } },
    state: toState(after),
  },
});

export const recurringTaskArchivedEvent = (
  recurring: RecurringTaskRow,
): RecurringTaskArchivedEvent => ({
  name: 'recurring_task.archived',
  ...about(recurring),
  data: {
    changes: { archivedAt: { from: null, to: recurring.archivedAt } },
    state: toState(recurring),
  },
});

export const recurringTaskRestoredEvent = (
  before: RecurringTaskRow,
  after: RecurringTaskRow,
): RecurringTaskRestoredEvent => ({
  name: 'recurring_task.restored',
  ...about(after),
  data: {
    changes: { archivedAt: { from: before.archivedAt, to: null } },
    state: toState(after),
  },
});
