import type { Task } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import { listAreas, listProjects, listTasks } from '@/lib/api';

export const useProjects = () =>
  useQuery({ queryKey: ['projects'], queryFn: listProjects });

export const useAreas = () =>
  useQuery({ queryKey: ['areas'], queryFn: listAreas });

/**
 * The tasks of a project or an area, which include those in the area's
 * projects. Finished tasks are included, and archived ones are not.
 */
export const useTasksIn = (place: { projectId: string } | { areaId: string }) =>
  useQuery({
    queryKey: ['tasks', place],
    queryFn: () => listTasks(place),
    select: withoutArchived,
  });

const withoutArchived = (tasks: Task[]) =>
  tasks.filter(({ archivedAt }) => archivedAt === null);
