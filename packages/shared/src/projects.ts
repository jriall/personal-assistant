import type { Project, ProjectDue } from '@personal-assistant/api-client';
import { today } from './dates';
import { describeDue } from './due-dates';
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

/** Finished and archived projects are never due. */
export const isProjectOpen = ({
  status,
  archivedAt,
}: Pick<Project, 'status' | 'archivedAt'>) =>
  status !== 'done' && status !== 'not_doing' && archivedAt === null;

/** Null without a due date. */
export const projectDue = (
  project: Pick<Project, 'status' | 'dueDate' | 'archivedAt'>,
  currentDate = today(),
) =>
  project.dueDate === null
    ? null
    : describeDue(project.dueDate, {
        isOpen: isProjectOpen(project),
        currentDate,
      });
