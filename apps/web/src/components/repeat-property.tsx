'use client';

import type { Task } from '@personal-assistant/api-client';
import {
  describeSchedule,
  newRepeat,
  toSchedule,
} from '@personal-assistant/shared';
import { RepeatIcon } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { Property } from '@/components/details-page';
import { FormProperties } from '@/components/create-dialog';
import { valueButton } from '@/components/editable-cells';
import {
  OftenSelect,
  RepeatFields,
  RepeatPreview,
} from '@/components/repeat-fields';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useCreateRecurringTask } from '@/hooks/use-recurring-task-mutations';

/** How often a task repeats, or a way to make it. */
export function RepeatProperty({ task }: { task: Task }) {
  if (task.recurrence) {
    const { recurringTaskId, schedule } = task.recurrence;
    return (
      <Property name="Repeats">
        <Link
          href={`/recurring-tasks/${recurringTaskId}`}
          className="inline-flex items-center gap-1.5 underline underline-offset-4 pointer-coarse:-my-1.5 pointer-coarse:py-3"
        >
          <RepeatIcon aria-hidden className="size-4" />
          {describeSchedule(schedule)}
        </Link>
      </Property>
    );
  }
  // The API refuses these.
  if (task.completedAt || task.archivedAt) return null;
  return (
    <Property name="Repeats">
      <MakeRecurring task={task} />
    </Property>
  );
}

function MakeRecurring({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={valueButton}>Doesn’t repeat</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Repeat this task</DialogTitle>
          <DialogDescription>
            {task.action === 'waiting'
              ? 'It stays in Waiting, and later ones start in Scheduled.'
              : 'It moves to Scheduled, due on the first date.'}
          </DialogDescription>
        </DialogHeader>
        <RepeatForm task={task} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RepeatForm({ task, onSaved }: { task: Task; onSaved: () => void }) {
  // Kept while the form is open, so that trying again cannot create two.
  const [id] = useState(() => crypto.randomUUID());
  const [repeat, setRepeat] = useState(() => newRepeat('week', task.dueDate));
  const [showsMissing, setShowsMissing] = useState(false);
  const startsOnButton = useRef<HTMLButtonElement>(null);
  const create = useCreateRecurringTask();
  const schedule = toSchedule(repeat);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (create.isPending) return;
    if (!schedule) {
      setShowsMissing(true);
      if (!repeat.startsOn) startsOnButton.current?.focus();
      return;
    }
    create.mutate({ id, taskId: task.id, schedule }, { onSuccess: onSaved });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <FormProperties>
        <div className="sm:grid sm:grid-cols-2 sm:gap-4">
          <OftenSelect value={repeat} onChange={setRepeat} />
          <RepeatFields
            value={repeat}
            onChange={setRepeat}
            startsOnButton={startsOnButton}
            showsMissing={showsMissing}
          />
        </div>
      </FormProperties>
      {schedule && <RepeatPreview schedule={schedule} query={schedule} />}
      <DialogFooter>
        <Button type="submit" disabled={create.isPending}>
          Repeat
        </Button>
      </DialogFooter>
    </form>
  );
}
