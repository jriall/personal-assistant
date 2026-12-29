import type {
  AreaSort,
  BookSort,
  NoteSort,
  ProjectSort,
  TaskSort,
} from '@personal-assistant/api-client';

/** What a list can be sorted by. */
export type SortChoice<Key> = { sortKey: Key; label: string };

/** A list without a sort uses its view's own order. */
export type Sort<Key> = { sort?: Key; direction?: 'asc' | 'desc' };

export const sortDirections = [
  { value: 'asc', label: 'Ascending' },
  { value: 'desc', label: 'Descending' },
] as const;

/** Names the button that changes the sort, for screen readers. */
export const describeSort = <Key>(
  choices: SortChoice<Key>[],
  { sort, direction }: Sort<Key>,
) => {
  const current = choices.find(({ sortKey }) => sortKey === sort);
  return current
    ? `Sort: ${current.label}, ${direction === 'desc' ? 'descending' : 'ascending'}`
    : 'Sort: default';
};

export const taskSorts: SortChoice<TaskSort>[] = [
  { sortKey: 'title', label: 'Title' },
  { sortKey: 'action', label: 'Action' },
  { sortKey: 'status', label: 'Status' },
  { sortKey: 'dueDate', label: 'Due date' },
  { sortKey: 'priority', label: 'Priority' },
  { sortKey: 'project', label: 'Project' },
  { sortKey: 'area', label: 'Area' },
];

export const projectSorts: SortChoice<ProjectSort>[] = [
  { sortKey: 'name', label: 'Name' },
  { sortKey: 'status', label: 'Status' },
  { sortKey: 'dueDate', label: 'Due date' },
  { sortKey: 'area', label: 'Area' },
];

export const areaSorts: SortChoice<AreaSort>[] = [
  { sortKey: 'name', label: 'Name' },
];

export const bookSorts: SortChoice<BookSort>[] = [
  { sortKey: 'title', label: 'Title' },
  { sortKey: 'author', label: 'Author' },
  { sortKey: 'status', label: 'Status' },
  { sortKey: 'rating', label: 'Rating' },
  { sortKey: 'startDate', label: 'Started' },
  { sortKey: 'finishDate', label: 'Finished' },
];

export const noteSorts: SortChoice<NoteSort>[] = [
  { sortKey: 'title', label: 'Title' },
  { sortKey: 'project', label: 'Project' },
  { sortKey: 'area', label: 'Area' },
  { sortKey: 'createdAt', label: 'Created' },
  { sortKey: 'updatedAt', label: 'Updated' },
];
