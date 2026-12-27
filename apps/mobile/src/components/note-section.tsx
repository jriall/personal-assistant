import type { NoteSort, Project } from '@personal-assistant/api-client';
import { nameOf, noteSorts, type Sort } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ItemSection } from '@/components/item-section';
import { SortControl } from '@/components/list-controls';
import { NoteRow } from '@/components/note-row';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { notePages, notesQuery } from '@/lib/api';

type Parent = { projectId: string } | { areaId: string };

/** The notes in a project or area that are not archived. */
export function useActiveNotes(parent: Parent) {
  const [sort, setSort] = useState<Sort<NoteSort>>({});
  // The copy has the notes of every project and area.
  const saved = useSavedList(notesQuery({ view: 'active', ...sort }));
  const list = usePagedList(
    notePages({ view: 'active', ...parent, ...sort }),
    saved && {
      ...saved,
      items: saved.items.filter((note) =>
        'projectId' in parent
          ? note.projectId === parent.projectId
          : note.areaId === parent.areaId,
      ),
    },
  );
  return { list, sort, setSort };
}

export function NoteSection({
  notes,
  parent,
  canAdd,
  projects = [],
  empty,
}: {
  notes: ReturnType<typeof useActiveNotes>;
  /** Where a new note starts. */
  parent: Parent;
  canAdd: boolean;
  /** To name the project of each note, unless they are all in the same one. */
  projects?: Project[];
  empty: string;
}) {
  const router = useRouter();
  return (
    <ItemSection
      item="note"
      list={notes.list}
      empty={empty}
      sortControl={
        <SortControl
          choices={noteSorts}
          sort={notes.sort}
          onChange={notes.setSort}
        />
      }
      onAdd={
        canAdd
          ? () => router.navigate({ pathname: '/notes/new', params: parent })
          : undefined
      }
    >
      {(note) => (
        <NoteRow note={note} project={nameOf(projects, note.projectId)} />
      )}
    </ItemSection>
  );
}
