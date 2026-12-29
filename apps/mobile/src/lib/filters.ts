import type { ListProjects, Project } from '@personal-assistant/api-client';
import {
  fromDate,
  isProjectOverdue,
  NO_PLACE,
  toDate,
} from '@personal-assistant/shared';

// The API filters the lists. These repeat its rules only to count what each
// choice of a filter would show, from the copy of the lists on the phone.

type Place = { projectId: string | null; areaId: string | null };

const isIn = (id: string | null, wanted: string | null) =>
  wanted === null || id === (wanted === NO_PLACE ? null : wanted);

/** For tasks and notes. A null filter matches everything. */
export const matchesPlace = (item: Place, filters: Place) =>
  isIn(item.projectId, filters.projectId) && isIn(item.areaId, filters.areaId);

function isDue(
  project: Project,
  due: NonNullable<ListProjects['due']>,
  today: string,
) {
  if (due === 'none') return project.dueDate === null;
  if (due === 'overdue') return isProjectOverdue(project, today);
  const inAWeek = toDate(today);
  inAWeek.setDate(inAWeek.getDate() + 7);
  return (
    project.dueDate !== null &&
    project.dueDate >= today &&
    // Leaves out finished and archived projects, which are never due.
    isProjectOverdue(project, fromDate(inAWeek))
  );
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
