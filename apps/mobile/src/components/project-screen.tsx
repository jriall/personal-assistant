import type { Area, Project } from '@personal-assistant/api-client';
import { isProjectOverdue, NAME_MAX } from '@personal-assistant/shared';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import {
  ArchiveButton,
  DescriptionInput,
  DetailsPlaceholder,
  HeadingInput,
  Times,
} from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { NoteSection, useActiveNotes } from '@/components/note-section';
import {
  ProjectFields,
  type ProjectFieldValues,
} from '@/components/project-fields';
import { RefreshError } from '@/components/refresh-error';
import { TaskSection } from '@/components/task-section';
import { useActiveTasks } from '@/hooks/use-active-tasks';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { useItemText } from '@/hooks/use-item-text';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectsQuery } from '@/lib/api';
import { projectText } from '@/lib/item-text';
import { update } from '@/lib/project-changes';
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
      canEditText={isFromThisRun(projects.dataUpdatedAt)}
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
  canEditText,
}: {
  project: Project;
  areas: Area[];
  /** Where these came from. */
  queries: UseQueryResult[];
  /** False for an old copy, which could replace newer text. */
  canEditText: boolean;
}) {
  const today = useToday();
  const parent = { projectId: project.id };
  const tasks = useActiveTasks(parent);
  const notes = useActiveNotes(parent);
  const name = useItemText(projectText(project.id, 'name'), project.name);
  const description = useItemText(
    projectText(project.id, 'description'),
    project.description ?? '',
  );
  const { pending, change } = useFieldChanges<ProjectFieldValues>(
    (changes, property) => update(project.id, changes, property),
  );
  const values = { ...project, ...pending };
  return (
    <FormScreen>
      <RefreshError
        name="this project"
        queries={[
          ...queries,
          ...(tasks.list.data ? [tasks.list] : []),
          ...(notes.list.data ? [notes.list] : []),
        ]}
      />
      <HeadingInput
        label="Name"
        text={name}
        maxLength={NAME_MAX}
        editable={canEditText}
      />
      <ProjectFields
        values={values}
        areas={areas}
        isOverdue={isProjectOverdue(values, today)}
        onChange={change}
      />
      <Times item={project} />
      <TaskSection
        tasks={tasks}
        parent={parent}
        // Nothing can be added to an archived project.
        canAdd={project.archivedAt === null}
        empty="No tasks in this project."
      />
      <NoteSection
        notes={notes}
        parent={parent}
        canAdd={project.archivedAt === null}
        empty="No notes in this project."
      />
      <DescriptionInput
        kind="project"
        item={project}
        hasHeading
        text={description}
        editable={canEditText}
      />
      <ArchiveButton kind="project" item={project} />
    </FormScreen>
  );
}
