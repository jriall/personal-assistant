import type {
  ListProjects,
  Project,
  Task,
  TaskView,
} from '@personal-assistant/api-client';
import {
  fromDate,
  isProjectOpen,
  NO_PLACE,
  toDate,
} from '@personal-assistant/shared';

// The API filters the lists. These repeat its rules only to count what each
// choice of a filter would show, from the copy of the lists on the phone, and to
// place the tasks that are waiting to be sent.

type Place = { projectId: string | null; areaId: string | null };

const isIn = (id: string | null, wanted: string | null) =>
  wanted === null || id === (wanted === NO_PLACE ? null : wanted);

/** For tasks and notes. A null filter matches everything. */
export const matchesPlace = (item: Place, filters: Place) =>
  isIn(item.projectId, filters.projectId) && isIn(item.areaId, filters.areaId);

function inAWeek(today: string) {
  const date = toDate(today);
  date.setDate(date.getDate() + 7);
  return fromDate(date);
}

/** Whether a view has a task that is not archived. `done_today` is left out. */
export function matchesView(
  { action, status, dueDate }: Pick<Task, 'action' | 'status' | 'dueDate'>,
  view: TaskView,
  today: string,
) {
  if (view === 'active') return true;
  if (status === 'done' || status === 'not_doing') return view === 'completed';
  if (view === 'due_soon') return dueDate !== null && dueDate <= inAWeek(today);
  const isDueNow =
    action === 'scheduled' && dueDate !== null && dueDate <= today;
  return action === view || (view === 'next' && isDueNow);
}

function isDue(
  project: Project,
  due: NonNullable<ListProjects['due']>,
  today: string,
) {
  if (due === 'none') return project.dueDate === null;
  if (project.dueDate === null || !isProjectOpen(project)) return false;
  if (due === 'overdue') return project.dueDate < today;
  return project.dueDate >= today && project.dueDate <= inAWeek(today);
}

export type ProjectFilters = {
  areaId: string | null;
  status: Project['status'] | null;
  due: NonNullable<ListProjects['due']> | null;
};

export const matchesProject = (
  project: Project,
  { areaId, status, due }: ProjectFilters,
  today: string,
) =>
  isIn(project.areaId, areaId) &&
  (status === null || project.status === status) &&
  (due === null || isDue(project, due, today));
