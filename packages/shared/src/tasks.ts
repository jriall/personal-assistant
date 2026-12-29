import type { Task, TaskView } from '@personal-assistant/api-client';
import type { PillColor } from './options';
import { today } from './dates';
import { describeDue } from './due-dates';

/** The most characters the API accepts, including Markdown symbols. */
export const DESCRIPTION_MAX = 20_000;

export const TITLE_MAX = 500;

export const actionLabels: Record<Task['action'], string> = {
  inbox: 'Inbox',
  next: 'Next',
  waiting: 'Waiting',
  scheduled: 'Scheduled',
  someday: 'Someday',
};

export const actionColors: Record<Task['action'], PillColor> = {
  inbox: 'blue-grey',
  next: 'ochre',
  waiting: 'purple',
  scheduled: 'teal',
  someday: 'stone',
};

export const statusLabels: Record<Task['status'], string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  done: 'Done',
  not_doing: 'Not doing',
};

export const statusColors: Record<Task['status'], PillColor> = {
  not_started: 'stone',
  in_progress: 'blue',
  done: 'green',
  not_doing: 'grey',
};

export const priorityLabels: Record<NonNullable<Task['priority']>, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const priorityColors: Record<
  NonNullable<Task['priority']>,
  PillColor
> = {
  high: 'red',
  medium: 'amber',
  low: 'sage',
};

type View = {
  view: TaskView;
  label: string;
  empty: string;
};

const inbox: View = {
  view: 'inbox',
  label: 'Inbox',
  empty: 'Your inbox is empty.',
};

export const views: View[] = [
  inbox,
  { view: 'next', label: 'Next', empty: 'Nothing to do next.' },
  {
    view: 'waiting',
    label: 'Waiting',
    empty: "You're not waiting on anything.",
  },
  { view: 'scheduled', label: 'Scheduled', empty: 'Nothing is scheduled.' },
  { view: 'someday', label: 'Someday', empty: 'Nothing saved for someday.' },
  {
    view: 'completed',
    label: 'Completed',
    empty: 'No completed tasks yet.',
  },
  {
    view: 'archived',
    label: 'Archived',
    empty: 'Nothing is archived.',
  },
];

/** Falls back to Inbox when there is no name, or it is unknown. */
export const findView = (name: string | null) =>
  views.find(({ view }) => view === name) ?? inbox;

/** A new task starts in the current tab, unless that tab is not an action. */
export const actionForNewTask = (view: TaskView): Task['action'] =>
  view in actionLabels ? (view as Task['action']) : 'inbox';

/** Null without a due date. */
export const taskDue = (
  {
    dueDate,
    completedAt,
    archivedAt,
  }: Pick<Task, 'dueDate' | 'completedAt' | 'archivedAt'>,
  currentDate = today(),
) =>
  dueDate === null
    ? null
    : describeDue(dueDate, {
        isOpen: completedAt === null && archivedAt === null,
        currentDate,
      });

export const DUE_DATE_NEEDED = 'A scheduled task needs a due date';

/** The API refuses a scheduled task without a due date, so ask for one first. */
export const needsDueDate = ({
  action,
  dueDate,
}: Pick<Task, 'action' | 'dueDate'>) =>
  action === 'scheduled' && dueDate === null;
