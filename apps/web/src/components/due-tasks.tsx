import type { Task } from '@personal-assistant/api-client';
import {
  describeSchedule,
  priorityLabels,
  taskDue,
} from '@personal-assistant/shared';
import Link from 'next/link';
import { DoneButton } from '@/components/done-button';
import { Button } from '@/components/ui/button';
import { useSlideRows } from '@/hooks/use-slide-rows';
import { usePostponeTask } from '@/hooks/use-task-mutations';
import { cn } from '@/lib/utils';

/**
 * Tasks to tick off, open or move to tomorrow, with only what is unusual about
 * each.
 * Finished ones can only be opened, or opened again with the circle.
 */
export function DueTasks({
  label,
  tasks,
}: {
  /** For screen readers, because the circles already show it. */
  label: string;
  tasks: Task[];
}) {
  const rows = useSlideRows<HTMLUListElement>(tasks, 'due');
  return (
    // Positioned, so that its rows slide only when they move within it, and not
    // when the calendar loads above.
    <ul ref={rows} aria-label={label} className="relative">
      {tasks.map((task) => (
        <li key={task.id} className="flex min-h-14 items-center gap-2 border-b">
          <DoneButton task={task} />
          <Link
            href={`/tasks/${task.id}`}
            // One for every row would be a lot of requests.
            prefetch={false}
            className="group flex min-w-0 flex-1 flex-col py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <span
              className={cn(
                'min-w-0 wrap-anywhere underline-offset-4 group-hover:underline',
                task.completedAt && 'text-muted-foreground',
              )}
            >
              {task.title}
            </span>
            {!task.completedAt && <Notes task={task} />}
          </Link>
          {!task.completedAt && <PostponeButton task={task} />}
        </li>
      ))}
    </ul>
  );
}

function PostponeButton({ task }: { task: Task }) {
  const postpone = usePostponeTask(task);
  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-muted-foreground"
      aria-label={`Move to tomorrow: ${task.title}`}
      // Disabling it would lose keyboard focus.
      aria-disabled={postpone.isPending}
      onClick={() => {
        if (!postpone.isPending) postpone.mutate();
      }}
    >
      Move to tomorrow
    </Button>
  );
}

/** Being due today says nothing here, so only what is late has a colour. */
function Notes({ task }: { task: Task }) {
  const due = taskDue(task);
  const notes = [
    due?.urgency === 'overdue' && { text: due.label, isUrgent: true },
    task.priority === 'high' && {
      text: `${priorityLabels.high} priority`,
      isUrgent: true,
    },
    task.recurrence && {
      text: describeSchedule(task.recurrence.schedule),
      isUrgent: false,
    },
  ].filter((note) => !!note);
  if (notes.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-x-4 text-sm text-muted-foreground sm:justify-end">
      {notes.map(({ text, isUrgent }) => (
        <span key={text} className={isUrgent ? 'text-destructive' : undefined}>
          {text}
        </span>
      ))}
    </span>
  );
}
