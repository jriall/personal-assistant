'use client';

import type { Task } from '@personal-assistant/api-client';
import { CircleCheckIcon, CircleIcon, CircleXIcon } from 'lucide-react';
import { useState } from 'react';
import { currentValue } from '@/hooks/use-change';
import { useUpdateTask } from '@/hooks/use-task-mutations';
import { cn } from '@/lib/utils';

/** A circle that finishes a task in a list, or opens it again. */
export function DoneButton({ task }: { task: Task }) {
  const save = useUpdateTask(task, 'status');
  const status = currentValue(save, task, 'status');
  const isFinished = status === 'done' || status === 'not_doing';
  // Otherwise every tick would move when a list of finished tasks opens.
  const [wasPressed, setWasPressed] = useState(false);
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
        'flex size-8 items-center justify-center rounded-full outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring max-wide:size-11',
        isFinished
          ? 'text-pill-green'
          : 'text-muted-foreground hover:text-foreground',
      )}
      onClick={() => {
        if (save.isPending) return;
        setWasPressed(true);
        save.mutate({ status: isFinished ? 'not_started' : 'done' });
      }}
    >
      <Circle
        aria-hidden
        className={cn(
          'size-5 rounded-full',
          wasPressed && isFinished && 'animate-tick',
        )}
      />
    </button>
  );
}
