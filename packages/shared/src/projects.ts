import type { Project, ProjectDue } from '@personal-assistant/api-client';
import { today } from './dates';
import { toOptions, type Option, type PillColor } from './options';
import { statusColors, statusLabels } from './tasks';

// The statuses are separate from those of tasks in the API, but look the same
// for as long as their values match.

export const projectStatusLabels: Record<Project['status'], string> =
  statusLabels;

export const projectStatusColors: Record<Project['status'], PillColor> =
  statusColors;

export const projectStatusOptions = toOptions(
  projectStatusLabels,
  projectStatusColors,
);

export const projectStatusFilters: Option<Project['status'] | null>[] = [
  { value: null, label: 'All statuses' },
  ...projectStatusOptions,
];

export const projectDueFilters: Option<ProjectDue | null>[] = [
  { value: null, label: 'Any due date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'within_week', label: 'Due within a week' },
  { value: 'none', label: 'No due date' },
];

/** Due today counts as overdue. Finished and archived projects never are. */
export const isProjectOverdue = (
  project: Pick<Project, 'status' | 'dueDate' | 'archivedAt'>,
  currentDate = today(),
) =>
  project.dueDate !== null &&
  project.dueDate <= currentDate &&
  project.status !== 'done' &&
  project.status !== 'not_doing' &&
  project.archivedAt === null;
