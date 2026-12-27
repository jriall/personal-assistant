import type { Area, Project } from '@personal-assistant/api-client';
import { available, NAME_MAX } from '@personal-assistant/shared';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import {
  ArchiveButton,
  DetailsPlaceholder,
  HeadingInput,
  Times,
} from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { OptionField } from '@/components/option-field';
import { RefreshError } from '@/components/refresh-error';
import { TaskSection } from '@/components/task-section';
import { useActiveTasks } from '@/hooks/use-active-tasks';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { useItemText } from '@/hooks/use-item-text';
import { areasQuery, projectsQuery, updateProject } from '@/lib/api';
import { projectName } from '@/lib/item-text';
import { isFromThisRun } from '@/lib/saved-lists';

export function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The list holds every project, so there is no need to ask for this one.
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const project = projects.data?.find((candidate) => candidate.id === id);
  return project && areas.data ? (
    <ProjectEditor
      key={id}
      project={project}
      areas={areas.data}
      queries={[projects, areas]}
      canEditName={isFromThisRun(projects.dataUpdatedAt)}
    />
  ) : (
    <DetailsPlaceholder kind="project" queries={[projects, areas]} />
  );
}

/** Shows a project. Everything can be edited in place, and saves by itself. */
function ProjectEditor({
  project,
  areas,
  queries,
  canEditName,
}: {
  project: Project;
  areas: Area[];
  /** Where these came from. */
  queries: UseQueryResult[];
  /** False for an old copy, which could replace a newer name. */
  canEditName: boolean;
}) {
  const parent = { projectId: project.id };
  const tasks = useActiveTasks(parent);
  const name = useItemText(projectName(project.id), project.name);
  const { pending, change } = useFieldChanges<Pick<Project, 'areaId'>>(
    (changes, property) => ({
      change: { verb: 'update', item: 'project', property },
      run: () => updateProject(project.id, changes),
    }),
  );
  const { areaId } = { ...project, ...pending };
  return (
    <FormScreen>
      <RefreshError
        name="this project"
        queries={[...queries, ...(tasks.items ? [tasks] : [])]}
      />
      <HeadingInput
        label="Name"
        text={name}
        maxLength={NAME_MAX}
        editable={canEditName}
      />
      <OptionField
        label="Area"
        value={areaId}
        options={available(areas, areaId)}
        onChange={(newAreaId) => change({ areaId: newAreaId }, 'area')}
      />
      <TaskSection
        tasks={tasks}
        parent={parent}
        // Nothing can be added to an archived project.
        canAdd={project.archivedAt === null}
        empty="No tasks in this project."
      />
      <Times item={project} />
      <ArchiveButton kind="project" item={project} />
    </FormScreen>
  );
}
