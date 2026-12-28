import type { Project, UpdateProject } from '@personal-assistant/api-client';
import type { ProjectFieldValues } from '@/components/project-fields';
import { updateProject } from './api';
import { valuesBefore, type ItemChange } from './item-changes';

/** `property` names what is being changed, for the message. */
export const update = (
  id: string,
  body: UpdateProject,
  property: string,
): ItemChange => ({
  change: { verb: 'update', item: 'project', property },
  run: () => updateProject(id, body),
});

/** Changes a project from a list, where a tap in the wrong place is easy. */
export const updateWithUndo = (
  project: Project,
  changes: Partial<ProjectFieldValues>,
  property: string,
): ItemChange => ({
  ...update(project.id, changes, property),
  undo: update(
    project.id,
    valuesBefore<ProjectFieldValues>(project, changes),
    property,
  ),
});
