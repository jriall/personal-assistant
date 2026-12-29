import type { Project, UpdateProject } from '@personal-assistant/api-client';
import { useArchiveOrRestore, useChange } from '@/hooks/use-change';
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
export function useUpdateProject(project: Project, property: string) {
  const change = { verb: 'update', item: 'project', property } as const;
  return useChange(
    change,
    // Everything in a project takes its area.
    ['projects', 'tasks', 'recurring-tasks', 'notes'],
    (body: UpdateProject) => updateProject(project.id, body),
    {
      undo: ({ status }) =>
        status && {
          change,
          run: () => updateProject(project.id, { status: project.status }),
        },
    },
  );
}

export const useArchiveOrRestoreProject = (project: Project) =>
  useArchiveOrRestore(
    'project',
    project,
    ['projects'],
    { archive: archiveProject, restore: restoreProject },
    {
      followUp: (toastId) =>
        addRepeatsToToast(toastId, ({ projectId }) => projectId === project.id),
    },
  );
