import type {
  Area,
  ListNotes,
  NoteSort,
  Project,
} from '@personal-assistant/api-client';
import { formatTime } from '@personal-assistant/shared';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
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
  { label: 'Project', sortKey: 'project', width: 'w-44', isNamedOnCard: true },
  { label: 'Area', sortKey: 'area', width: 'w-36', isNamedOnCard: true },
  {
    label: 'Created',
    sortKey: 'createdAt',
    width: 'w-44',
    isNamedOnCard: true,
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
  empty,
}: {
  /** Which notes to list. */
  query: ListNotes;
  projects: Project[];
  areas: Area[];
  sortParams?: SortParams;
  empty: string;
}) => (
  <ItemTable
    name="notes"
    queryKey={['notes', query]}
    list={(options) => listNotes({ ...query, ...options })}
    columns={columns}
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
          <NoteProjectCell key="project" note={note} projects={projects} />,
          <NoteAreaCell key="area" note={note} areas={areas} />,
          formatTime(note.createdAt),
          formatTime(note.updatedAt),
        ]}
        archiveButton={<ArchiveNoteButton note={note} isIcon />}
      />
    )}
  </ItemTable>
);
