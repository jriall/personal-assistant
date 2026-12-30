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

/** Which tab a task that is not archived is in. */
export function matchesView(
  { action, status, dueDate }: Pick<Task, 'action' | 'status' | 'dueDate'>,
  view: TaskView,
  today: string,
) {
  if (view === 'active') return true;
  if (status === 'done' || status === 'not_doing') return view === 'completed';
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
  const inAWeek = toDate(today);
  inAWeek.setDate(inAWeek.getDate() + 7);
  return project.dueDate >= today && project.dueDate <= fromDate(inAWeek);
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
