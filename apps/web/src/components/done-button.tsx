'use client';

import type { Task } from '@personal-assistant/api-client';
import { CircleCheckIcon, CircleIcon, CircleXIcon } from 'lucide-react';
import { currentValue } from '@/hooks/use-change';
import { useUpdateTask } from '@/hooks/use-task-mutations';
import { cn } from '@/lib/utils';

/** A circle that finishes a task in a list, or opens it again. */
export function DoneButton({ task }: { task: Task }) {
  const save = useUpdateTask(task, 'status');
  const status = currentValue(save, task, 'status');
  const isFinished = status === 'done' || status === 'not_doing';
  const Circle = !isFinished
    ? CircleIcon
    : status === 'not_doing'
      ? CircleXIcon
      : CircleCheckIcon;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isFinished}
      aria-label={`Done: ${task.title}`}
      // Disabling it would lose keyboard focus.
      aria-disabled={save.isPending}
      className={cn(
        'flex size-8 items-center justify-center rounded-full outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring max-wide:size-11',
        isFinished
          ? 'text-pill-green'
          : 'text-muted-foreground hover:text-foreground',
      )}
      onClick={() =>
        !save.isPending &&
        save.mutate({ status: isFinished ? 'not_started' : 'done' })
      }
    >
      <Circle aria-hidden className="size-5" />
    </button>
  );
}
