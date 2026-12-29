import type { Project, UpdateProject } from '@personal-assistant/api-client';
import { useChange } from '@/hooks/use-change';
import {
  archiveProject,
  createProject,
  restoreProject,
  updateProject,
} from '@/lib/api';
import { addRepeatsToToast } from '@/lib/active-repeats';

export const useCreateProject = () =>
  useChange({ verb: 'create', item: 'project' }, ['projects'], createProject);

/** `property` names what is being changed, for the toast. */
export const useUpdateProject = (project: Project, property: string) =>
  useChange(
    { verb: 'update', item: 'project', property },
    // Everything in a project takes its area.
    ['projects', 'tasks', 'recurring-tasks', 'notes'],
    (body: UpdateProject) => updateProject(project.id, body),
  );

/** Archives an active project, or restores an archived one. */
export function useArchiveOrRestoreProject(project: Project) {
  const isActive = project.archivedAt === null;
  return useChange(
    { verb: isActive ? 'archive' : 'restore', item: 'project' },
    ['projects'],
    () => (isActive ? archiveProject : restoreProject)(project.id),
    async (toastId) => {
      if (!isActive) return;
      await addRepeatsToToast(
        toastId,
        ({ projectId }) => projectId === project.id,
      );
    },
  );
}
