import type { Task } from '@personal-assistant/api-client';
import { daysAway } from '@personal-assistant/shared';
import { SkipForwardIcon, TriangleAlertIcon } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useSkipTask } from '@/hooks/use-task-mutations';

export function SkipButton({ task }: { task: Task }) {
  const skip = useSkipTask(task);
  return (
    <Button
      variant="secondary"
      // Disabling it would lose keyboard focus.
      aria-disabled={skip.isPending}
      onClick={() => !skip.isPending && skip.mutate()}
    >
      <SkipForwardIcon />
      Skip
    </Button>
  );
}

/** What to know before changing or doing the open task of a recurring one. */
export const RecurrenceNotes = ({
  recurrence,
}: {
  recurrence: NonNullable<Task['recurrence']>;
}) => (
  <div className="flex flex-col gap-3 text-sm">
    {recurrence.isCloseToLast && recurrence.lastDoneOn && (
      <p className="flex items-start gap-2 rounded-lg border bg-card px-3 py-2">
        <TriangleAlertIcon
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-pill-amber"
        />
        {`This is due soon after the last one, which was done ${daysAway(recurrence.lastDoneOn)}. You can skip it.`}
      </p>
    )}
    <p className="text-muted-foreground">
      Changes here affect only this one. To change later ones too,{' '}
      <Link
        href={`/recurring-tasks/${recurrence.recurringTaskId}`}
        className="underline underline-offset-4"
      >
        edit the recurring task
      </Link>
      .
    </p>
  </div>
);
