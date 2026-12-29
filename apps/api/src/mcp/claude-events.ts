import type { BaseEvent } from '../events/event.js';

// What Claude read, with an event for each tool that only reads. A tool that
// changes something needs none here, because the service records the change.

/** Which part of a list Claude asked for, and what it was given. */
interface ListedPage {
  view: string;
  limit: number;
  offset: number;
  returnedCount: number;
  /** How many items match, on every page. */
  totalCount: number;
}

interface ListedTasks extends ListedPage {
  projectId: string | null;
  areaId: string | null;
}

interface ListedNotes extends ListedPage {
  projectId: string | null;
  areaId: string | null;
}

interface ListedBooks extends ListedPage {
  areaId: string | null;
}

interface ListedProjects extends ListedPage {
  status: string | null;
  areaId: string | null;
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
  projectId,
  areaId,
  limit,
  offset,
  returnedCount,
  totalCount,
}: ListedTasks): ClaudeTasksListedEvent => ({
  name: 'claude.tasks_listed',
  data: { view, projectId, areaId, limit, offset, returnedCount, totalCount },
});

export const claudeTaskOpenedEvent = (id: string): ClaudeTaskOpenedEvent => ({
  name: 'claude.task_opened',
  item: { type: 'task', id },
  data: {},
});

export interface ClaudeProjectsListedEvent extends BaseEvent {
  name: 'claude.projects_listed';
  data: ListedProjects;
}

export interface ClaudeProjectOpenedEvent extends BaseEvent {
  name: 'claude.project_opened';
  data: Record<string, never>;
}

export const claudeProjectsListedEvent = ({
  view,
  status,
  areaId,
  limit,
  offset,
  returnedCount,
  totalCount,
}: ListedProjects): ClaudeProjectsListedEvent => ({
  name: 'claude.projects_listed',
  data: { view, status, areaId, limit, offset, returnedCount, totalCount },
});

export const claudeProjectOpenedEvent = (
  id: string,
): ClaudeProjectOpenedEvent => ({
  name: 'claude.project_opened',
  item: { type: 'project', id },
  data: {},
});

export interface ClaudeAreasListedEvent extends BaseEvent {
  name: 'claude.areas_listed';
  data: ListedPage;
}

export interface ClaudeAreaOpenedEvent extends BaseEvent {
  name: 'claude.area_opened';
  data: Record<string, never>;
}

export const claudeAreasListedEvent = ({
  view,
  limit,
  offset,
  returnedCount,
  totalCount,
}: ListedPage): ClaudeAreasListedEvent => ({
  name: 'claude.areas_listed',
  data: { view, limit, offset, returnedCount, totalCount },
});

export const claudeAreaOpenedEvent = (id: string): ClaudeAreaOpenedEvent => ({
  name: 'claude.area_opened',
  item: { type: 'area', id },
  data: {},
});

export interface ClaudeNotesListedEvent extends BaseEvent {
  name: 'claude.notes_listed';
  data: ListedNotes;
}

export interface ClaudeNoteOpenedEvent extends BaseEvent {
  name: 'claude.note_opened';
  data: Record<string, never>;
}

export const claudeNotesListedEvent = ({
  view,
  projectId,
  areaId,
  limit,
  offset,
  returnedCount,
  totalCount,
}: ListedNotes): ClaudeNotesListedEvent => ({
  name: 'claude.notes_listed',
  data: { view, projectId, areaId, limit, offset, returnedCount, totalCount },
});

export const claudeNoteOpenedEvent = (id: string): ClaudeNoteOpenedEvent => ({
  name: 'claude.note_opened',
  item: { type: 'note', id },
  data: {},
});

export interface ClaudeBooksListedEvent extends BaseEvent {
  name: 'claude.books_listed';
  data: ListedBooks;
}

export interface ClaudeBookOpenedEvent extends BaseEvent {
  name: 'claude.book_opened';
  data: Record<string, never>;
}

export const claudeBooksListedEvent = ({
  view,
  areaId,
  limit,
  offset,
  returnedCount,
  totalCount,
}: ListedBooks): ClaudeBooksListedEvent => ({
  name: 'claude.books_listed',
  data: { view, areaId, limit, offset, returnedCount, totalCount },
});

export const claudeBookOpenedEvent = (id: string): ClaudeBookOpenedEvent => ({
  name: 'claude.book_opened',
  item: { type: 'book', id },
  data: {},
});

export interface ClaudeBirthdaysListedEvent extends BaseEvent {
  name: 'claude.birthdays_listed';
  data: ListedPage;
}

export const claudeBirthdaysListedEvent = ({
  view,
  limit,
  offset,
  returnedCount,
  totalCount,
}: ListedPage): ClaudeBirthdaysListedEvent => ({
  name: 'claude.birthdays_listed',
  data: { view, limit, offset, returnedCount, totalCount },
});

/** The search itself is `search.performed`, but only for its first page. */
export interface ClaudeSearchResultsListedEvent extends BaseEvent {
  name: 'claude.search_results_listed';
  data: Omit<ListedPage, 'view'> & { isFuzzy: boolean };
}

export const claudeSearchResultsListedEvent = ({
  limit,
  offset,
  returnedCount,
  totalCount,
  isFuzzy,
}: ClaudeSearchResultsListedEvent['data']): ClaudeSearchResultsListedEvent => ({
  name: 'claude.search_results_listed',
  data: { limit, offset, returnedCount, totalCount, isFuzzy },
});
