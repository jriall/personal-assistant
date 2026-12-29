import type {
  Area,
  ListNotes,
  NoteSort,
  Project,
} from '@personal-assistant/api-client';
import { formatTime } from '@personal-assistant/shared';
import { FolderIcon, LayersIcon } from 'lucide-react';
import {
  ItemRow,
  ItemTable,
  shownWithin,
  type Column,
} from '@/components/item-table';
import {
  ArchiveNoteButton,
  NoteAreaCell,
  NoteProjectCell,
  NoteTitleCell,
} from '@/components/note-cells';
import type { SortParams } from '@/hooks/use-sort';
import { listNotes } from '@/lib/api';

const columns: Column<NoteSort>[] = [
  { label: 'Title', sortKey: 'title' },
  { label: 'Project', sortKey: 'project', width: 'w-44', cardIcon: FolderIcon },
  { label: 'Area', sortKey: 'area', width: 'w-36', cardIcon: LayersIcon },
  {
    label: 'Created',
    sortKey: 'createdAt',
    width: 'w-44',
    isHiddenOnCard: true,
  },
  {
    label: 'Updated',
    sortKey: 'updatedAt',
    width: 'w-44',
    isNamedOnCard: true,
  },
];

export const NoteTable = ({
  query,
  projects,
  areas,
  sortParams,
  within,
  empty,
}: {
  /** Which notes to list. */
  query: ListNotes;
  projects: Project[];
  areas: Area[];
  sortParams?: SortParams;
  /** What its page is about, which the list does not repeat. */
  within?: 'project' | 'area';
  empty: string;
}) => (
  <ItemTable
    name="notes"
    queryKey={['notes', query]}
    list={(options) => listNotes({ ...query, ...options })}
    columns={shownWithin(within, columns)}
    isPlainWhenEmpty={within !== undefined}
    sortParams={sortParams}
    empty={empty}
  >
    {(note) => (
      <ItemRow
        key={note.id}
        name={note.title}
        description={note.description}
        address={`/notes/${note.id}`}
        cells={[
          <NoteTitleCell key="title" note={note} />,
          within !== 'project' && (
            <NoteProjectCell key="project" note={note} projects={projects} />
          ),
          !within && <NoteAreaCell key="area" note={note} areas={areas} />,
          formatTime(note.createdAt),
          formatTime(note.updatedAt),
        ].filter(Boolean)}
        archiveButton={<ArchiveNoteButton note={note} isIcon />}
      />
    )}
  </ItemTable>
);
