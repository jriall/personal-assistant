import type {
  Area,
  Project,
  ProjectSort,
} from '@personal-assistant/api-client';
import { NAME_MAX, projectSorts, type Sort } from '@personal-assistant/shared';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { BookSection, useActiveBooks } from '@/components/book-section';
import { AddCoverButton, Cover } from '@/components/cover';
import {
  DescriptionInput,
  DetailsPlaceholder,
  HeadingInput,
  ItemHeader,
  Times,
} from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { ItemSection } from '@/components/item-section';
import { SortControl } from '@/components/list-controls';
import { NoteSection, useActiveNotes } from '@/components/note-section';
import { ProjectRow } from '@/components/project-row';
import { RefreshError } from '@/components/refresh-error';
import { TaskSection } from '@/components/task-section';
import { useCoverEditor } from '@/hooks/use-cover-editor';
import { useActiveTasks } from '@/hooks/use-active-tasks';
import { useItemText } from '@/hooks/use-item-text';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { useToday } from '@/hooks/use-today';
import {
  areasQuery,
  projectListQuery,
  projectPages,
  projectsQuery,
} from '@/lib/api';
import { areaText } from '@/lib/item-text';
import { isFromThisRun } from '@/lib/saved-lists';

// The projects shown are all in the same area.
const sorts = projectSorts.filter(({ sortKey }) => sortKey !== 'area');

export function AreaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The list holds every area, so there is no need to ask for this one.
  const areas = useQuery(areasQuery);
  const projects = useQuery(projectsQuery);
  const area = areas.data?.find((candidate) => candidate.id === id);
  return area && projects.data ? (
    <AreaEditor
      key={id}
      area={area}
      projects={projects.data}
      queries={[areas, projects]}
      canEditText={isFromThisRun(areas.dataUpdatedAt)}
    />
  ) : (
    <DetailsPlaceholder kind="area" queries={[areas, projects]} />
  );
}

/** Shows an area. Its text can be edited in place, and saves by itself. */
function AreaEditor({
  area,
  projects,
  queries,
  canEditText,
}: {
  area: Area;
  /** Every project, to name those that tasks and notes are in. */
  projects: Project[];
  /** Where these came from. */
  queries: UseQueryResult[];
  /** False for an old copy, which could replace newer text. */
  canEditText: boolean;
}) {
  const router = useRouter();
  const today = useToday();
  const parent = { areaId: area.id };
  const name = useItemText(areaText(area.id, 'name'), area.name);
  const description = useItemText(
    areaText(area.id, 'description'),
    area.description ?? '',
  );
  const tasks = useActiveTasks(parent);
  const books = useActiveBooks(area.id);
  const notes = useActiveNotes(parent);
  // Nothing can be added to an archived area.
  const canAdd = area.archivedAt === null;
  const [sort, setSort] = useState<Sort<ProjectSort>>({});
  // The copy has every area's projects.
  const saved = useSavedList(projectListQuery({ view: 'active', ...sort }));
  const active = usePagedList(
    projectPages({ view: 'active', ...parent, ...sort }),
    saved && {
      ...saved,
      items: saved.items.filter(({ areaId }) => areaId === area.id),
    },
  );
  const cover = useCoverEditor('area', area);
  return (
    <FormScreen>
      <ItemHeader
        kind="area"
        item={area}
        extraButton={<AddCoverButton editor={cover} />}
      />
      <Cover editor={cover} />
      <RefreshError
        name="this area"
        queries={[
          ...queries,
          ...(active.data ? [active] : []),
          ...(tasks.list.data ? [tasks.list] : []),
          ...(notes.list.data ? [notes.list] : []),
          ...(books.list.data ? [books.list] : []),
        ]}
      />
      <HeadingInput
        label="Name"
        text={name}
        maxLength={NAME_MAX}
        editable={canEditText}
      />
      <ItemSection
        item="project"
        list={active}
        empty="No projects in this area."
        sortControl={
          <SortControl choices={sorts} sort={sort} onChange={setSort} />
        }
        onAdd={
          canAdd
            ? () =>
                router.navigate({ pathname: '/projects/new', params: parent })
            : undefined
        }
      >
        {(project) => <ProjectRow project={project} today={today} />}
      </ItemSection>
      <TaskSection
        tasks={tasks}
        parent={parent}
        canAdd={canAdd}
        projects={projects}
        place="area"
      />
      <NoteSection
        notes={notes}
        parent={parent}
        canAdd={canAdd}
        projects={projects}
        empty="No notes in this area."
      />
      <BookSection books={books} areaId={area.id} canAdd={canAdd} />
      <DescriptionInput
        kind="area"
        item={area}
        hasHeading
        text={description}
        editable={canEditText}
      />
      <Times item={area} />
    </FormScreen>
  );
}
