import type { Task } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useStopAndArchive } from '@/hooks/use-recurring-task-mutations';
import { getRecurringTask } from '@/lib/api';

/**
 * Asks whether archiving the open task of a recurring one skips it or stops the
 * repeat. It is archived either way.
 */
export function ArchiveChoice({
  task,
  recurringTaskId: id,
  skip,
  open,
  onOpenChange,
}: {
  /** The open one. */
  task: Task;
  recurringTaskId: string;
  /** Archives only this task, which skips it. */
  skip: { isPending: boolean; mutate: () => void };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const stop = useStopAndArchive(id, task);
  // Its last task stays open after it stops, and there is then nothing to ask.
  const recurring = useQuery({
    queryKey: ['recurring-tasks', id],
    queryFn: () => getRecurringTask(id),
    enabled: open,
  });
  const isLast = !!recurring.data?.archivedAt;
  const isPending = skip.isPending || stop.isPending;

  function choose(change: { mutate: () => void }) {
    change.mutate();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isLast ? 'Archive the last one?' : 'Skip this one, or stop?'}
          </DialogTitle>
          <DialogDescription>
            {isLast
              ? 'The recurring task has already stopped, so nothing follows this one.'
              : 'This task is archived as Not doing either way. If you skip it, the next one appears as usual.'}
          </DialogDescription>
        </DialogHeader>
        <ErrorAlert
          title="Could not load the recurring task"
          error={recurring.error}
        />
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          {!isLast && (
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive"
              disabled={isPending || recurring.isPending}
              onClick={() => choose(stop)}
            >
              Stop repeating
            </Button>
          )}
          <Button
            disabled={isPending || recurring.isPending}
            onClick={() => choose(skip)}
          >
            {isLast ? 'Archive' : 'Skip this one'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
