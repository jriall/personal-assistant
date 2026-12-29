import type { BaseEvent } from '../events/event.js';

// What Claude read, with an event for each tool that only reads. A tool that
// changes something needs none here, because the service records the change.

/** Which part of a list Claude asked for, and what it was given. */
interface ListedTasks {
  view: string;
  limit: number;
  offset: number;
  returnedCount: number;
  /** How many tasks match, on every page. */
  totalCount: number;
}

export interface ClaudeTasksListedEvent extends BaseEvent {
  name: 'claude.tasks_listed';
  data: ListedTasks;
}

export interface ClaudeTaskOpenedEvent extends BaseEvent {
  name: 'claude.task_opened';
  data: Record<string, never>;
}

export const claudeTasksListedEvent = ({
  view,
  limit,
  offset,
  returnedCount,
  totalCount,
}: ListedTasks): ClaudeTasksListedEvent => ({
  name: 'claude.tasks_listed',
  data: { view, limit, offset, returnedCount, totalCount },
});

export const claudeTaskOpenedEvent = (id: string): ClaudeTaskOpenedEvent => ({
  name: 'claude.task_opened',
  item: { type: 'task', id },
  data: {},
});
