import type {
  Area,
  Birthday,
  Book,
  Habit,
  Note,
  Project,
  RecurringTask,
  Task,
} from '@personal-assistant/api-client';
import type { Change } from '@personal-assistant/shared';
import type { Place } from '@/components/place-fields';
import { describeRepeatsIn } from './notices';
import {
  archiveArea,
  archiveBirthday,
  archiveBook,
  archiveHabit,
  archiveNote,
  archiveProject,
  archiveTask,
  restoreArea,
  restoreBirthday,
  restoreBook,
  restoreHabit,
  restoreNote,
  restoreProject,
  restoreTask,
} from './api';

type Item =
  Task | RecurringTask | Project | Area | Book | Note | Birthday | Habit;

/** What the screen does not show after a change, and what to do about it. */
export type Notice = {
  text: string;
  action?: { label: string; change: ItemChange };
};

/** Something to do to an item, such as a task, and how to undo it. */
export type ItemChange = {
  /** Words the message shown if it fails, and says which lists to refresh. */
  change: Change;
  /** Null for a new task, which refreshes the lists itself once it is sent. */
  run: () => Promise<Item | null>;
  undo?: ItemChange;
  /** Finds out what to say afterwards, without delaying the change. */
  followUp?: (item: Item) => Promise<Notice | undefined>;
};

/** The first part of the key of every query that a change makes out of date. */
export const affectedLists = (change: Change): string[] => [
  ...changedLists(change),
  // Search results stay open under the item, and can show any part of it.
  'search',
];

/** The first part of the key of every query for this kind of item. */
export const listName = (item: Change['item']) =>
  `${item.replaceAll(' ', '-')}s`;

function changedLists({ verb, item, property }: Change): string[] {
  const own = listName(item);
  // Each of these can change, show or hide its upcoming task.
  if (item === 'recurring task') return [own, 'tasks'];
  // A recurring task shows its upcoming one, but not the text of it.
  if (item === 'task' && property !== 'title' && property !== 'description')
    return [own, 'recurring-tasks'];
  // Other lists do not show the description, which saves often while typing.
  if (verb !== 'update' || property === 'description') return [own];
  // Tasks and notes take their project's area, and lists can be sorted by these
  // names. The areas of a book are in order of name.
  if (item === 'project') return [own, 'tasks', 'recurring-tasks', 'notes'];
  if (item === 'area') return [own, 'projects', 'tasks', 'books', 'notes'];
  return [own];
}

const requests = {
  task: { archive: archiveTask, restore: restoreTask },
  project: { archive: archiveProject, restore: restoreProject },
  area: { archive: archiveArea, restore: restoreArea },
  book: { archive: archiveBook, restore: restoreBook },
  note: { archive: archiveNote, restore: restoreNote },
  birthday: { archive: archiveBirthday, restore: restoreBirthday },
  habit: { archive: archiveHabit, restore: restoreHabit },
};

const followUps: Partial<
  Record<keyof typeof requests, ItemChange['followUp']>
> = {
  project: ({ id }) => describeRepeatsIn(({ projectId }) => projectId === id),
  area: ({ id }) => describeRepeatsIn(({ areaId }) => areaId === id),
};

/**
 * Archives an active item, or restores an archived one. It needs no Undo,
 * because the button that does one then does the other.
 */
export function archiveOrRestore(
  item: keyof typeof requests,
  { id, archivedAt }: { id: string; archivedAt: string | null },
): ItemChange {
  const verb = archivedAt === null ? 'archive' : 'restore';
  return {
    change: { verb, item },
    run: () => requests[item][verb](id),
    followUp: verb === 'archive' ? followUps[item] : undefined,
  };
}

/** The values that some properties of an item had before they are changed. */
export const valuesBefore = <Values extends object>(
  item: Values,
  changes: Partial<Values>,
) =>
  Object.fromEntries(
    Object.keys(changes).map((key) => [key, item[key as keyof Values]]),
  ) as Partial<Values>;

/** The same, for a task or note, which loses its own area in a project. */
export const valuesBeforeMove = <Values extends Place>(
  item: Values,
  changes: Partial<Values>,
): Partial<Values> => ({
  ...valuesBefore(item, changes),
  // The API refuses an area for something in a project.
  ...(changes.projectId !== undefined &&
    item.projectId === null && { areaId: item.areaId }),
});
