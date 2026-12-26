import type { Task, TaskView } from '@personal-assistant/api-client';
import { ArchiveIcon, CircleCheckIcon, type LucideIcon } from 'lucide-react';
import type { PillColor } from '@/components/pill';
import { fromDate } from '@/lib/dates';

/** The most characters the API accepts, including Markdown symbols. */
export const DESCRIPTION_MAX = 20_000;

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
  icon?: LucideIcon;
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
    icon: CircleCheckIcon,
  },
  {
    view: 'archived',
    label: 'Archived',
    empty: 'Nothing is archived.',
    icon: ArchiveIcon,
  },
];

/** Falls back to Inbox when the address names no tab, or one that is unknown. */
export const findView = (name: string | null) =>
  views.find(({ view }) => view === name) ?? inbox;

/** A new task starts in the current tab, unless that tab is not an action. */
export const actionForNewTask = (view: TaskView): Task['action'] =>
  view in actionLabels ? (view as Task['action']) : 'inbox';

/** Due today counts as overdue. Finished and archived tasks never are. */
export const isOverdue = (task: Task) =>
  task.dueDate !== null &&
  // Today where the browser is.
  task.dueDate <= fromDate(new Date()) &&
  task.completedAt === null &&
  task.archivedAt === null;

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  // A date without a time is read as midnight UTC.
  timeZone: 'UTC',
});

export const formatDate = (date: string) => dateFormat.format(new Date(date));

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** A moment in time, shown in the browser's time zone. */
export const formatTime = (time: string) => timeFormat.format(new Date(time));
