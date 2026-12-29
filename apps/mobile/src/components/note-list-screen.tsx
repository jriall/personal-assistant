import type { ListNotes, NoteSort } from '@personal-assistant/api-client';
import {
  emptyNotes,
  NO_MATCHES,
  noteSorts,
  type Sort,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { AddButton } from '@/components/add-button';
import { ArchiveViews, type ItemView } from '@/components/archive-views';
import { ItemList } from '@/components/item-list';
import { PlaceFilterControl, SortControl } from '@/components/list-controls';
import { NoteRow } from '@/components/note-row';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import {
  areasQuery,
  notePages,
  notesQuery,
  projectsQuery,
  savedNotesQuery,
} from '@/lib/api';
import { matchesPlace } from '@/lib/filters';

export function NoteListScreen() {
  const [projectId, setProjectId] = useState<string | null>(null);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort<NoteSort>>({});
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const router = useRouter();
  const saved = useSavedList(savedNotesQuery);
  // Archived notes are not saved, so they have no counts.
  const count = (
    view: ItemView,
    changes: { projectId?: string | null; areaId?: string | null },
  ) =>
    view === 'archived'
      ? undefined
      : saved?.items.filter((item) =>
          matchesPlace(item, { projectId, areaId, ...changes }),
        ).length;
  return (
    <ArchiveViews
      onChange={() => setSort({})}
      controls={(view) => (
        <>
          <PlaceFilterControl
            name="project"
            hasNone
            items={projects.data}
            count={(id) => count(view, { projectId: id })}
            value={projectId}
            onChange={setProjectId}
          />
          <PlaceFilterControl
            name="area"
            hasNone
            items={areas.data}
            count={(id) => count(view, { areaId: id })}
            value={areaId}
            onChange={setAreaId}
          />
          <SortControl choices={noteSorts} sort={sort} onChange={setSort} />
        </>
      )}
      addButton={
        <AddButton
          label="New note"
          onPress={() =>
            router.navigate({
              pathname: '/notes/new',
              params: {
                ...(projectId && { projectId }),
                ...(areaId && { areaId }),
              },
            })
          }
        />
      }
    >
      {(view) => (
        <NoteList
          key={view}
          view={view}
          query={{
            view,
            projectId: projectId ?? undefined,
            areaId: areaId ?? undefined,
            ...sort,
          }}
        />
      )}
    </ArchiveViews>
  );
}

function NoteList({ view, query }: { view: ItemView; query: ListNotes }) {
  const notes = usePagedList(notePages(query), useSavedList(notesQuery(query)));
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  return (
    <ItemList
      item="note"
      list={notes}
      queries={[projects, areas]}
      empty={query.projectId || query.areaId ? NO_MATCHES : emptyNotes(view)}
    >
      {(note) => (
        <NoteRow note={note} projects={projects.data} areas={areas.data} />
      )}
    </ItemList>
  );
}
