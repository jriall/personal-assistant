'use client';

import type { RecurringTask } from '@personal-assistant/api-client';
import type { UseMutationResult } from '@tanstack/react-query';
import {
  ArchiveRestoreIcon,
  PauseIcon,
  PlayIcon,
  SquareIcon,
} from 'lucide-react';
import { useState } from 'react';
import { FormField } from '@/components/create-dialog';
import { FormDatePicker } from '@/components/date-picker';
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
import { useKeepFocus } from '@/hooks/use-keep-focus';
import {
  usePauseRecurringTask,
  useRestoreRecurringTask,
  useResumeRecurringTask,
  useStopRecurringTask,
} from '@/hooks/use-recurring-task-mutations';

type Props = { recurring: RecurringTask };

/** Pause or resume, and stop. Or restore, for one that has stopped. */
export function RecurringTaskButtons({ recurring }: Props) {
  const { archivedAt, pausedAt } = recurring;
  // Each button is replaced by another once it has been pressed.
  const keepFocus = useKeepFocus(`${archivedAt} ${pausedAt}`);
  return (
    <div {...keepFocus} className="flex flex-wrap gap-2 outline-none">
      {archivedAt ? (
        <RestoreButton recurring={recurring} />
      ) : (
        <>
          {pausedAt ? (
            <ResumeButton recurring={recurring} />
          ) : (
            <PauseButton recurring={recurring} />
          )}
          <StopButton recurring={recurring} />
        </>
      )}
    </div>
  );
}

function PauseButton({ recurring }: Props) {
  const pause = usePauseRecurringTask(recurring);
  return (
    <Button
      variant="secondary"
      aria-disabled={pause.isPending}
      onClick={() => !pause.isPending && pause.mutate()}
    >
      <PauseIcon />
      Pause
    </Button>
  );
}

const ResumeButton = ({ recurring }: Props) => (
  <StartAgainButton
    label="Resume"
    icon={<PlayIcon />}
    suggestedDate={recurring.resumesOn}
    change={useResumeRecurringTask(recurring)}
  />
);

export const RestoreButton = ({
  recurring,
  isIcon,
}: Props & { isIcon?: boolean }) => (
  <StartAgainButton
    label="Restore"
    icon={<ArchiveRestoreIcon />}
    // It is still paused once restored, so it asks when it is resumed instead.
    suggestedDate={recurring.pausedAt ? null : recurring.resumesOn}
    change={useRestoreRecurringTask(recurring)}
    iconFor={isIcon ? recurring.title : undefined}
  />
);

/** Asks when the next task is due, unless no date is needed. */
function StartAgainButton({
  label,
  icon,
  suggestedDate,
  change,
  iconFor,
}: {
  label: string;
  icon: React.ReactNode;
  suggestedDate: string | null;
  change: UseMutationResult<unknown, Error, string | undefined>;
  /** Shows only the icon, and names this for screen readers. */
  iconFor?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dueDate, setDueDate] = useState(suggestedDate);

  function start() {
    if (change.isPending) return;
    if (suggestedDate) {
      setDueDate(suggestedDate);
      setOpen(true);
    } else change.mutate(undefined);
  }

  return (
    <>
      <Button
        variant={iconFor ? 'ghost' : 'secondary'}
        size={iconFor ? 'icon' : 'default'}
        className={iconFor && 'text-muted-foreground'}
        aria-label={iconFor && `${label} ${iconFor}`}
        title={iconFor && label}
        aria-disabled={change.isPending}
        onClick={start}
      >
        {icon}
        {!iconFor && label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>
              Choose when the next one is due.
            </DialogDescription>
          </DialogHeader>
          <FormField id="next-due" label="Next due date">
            <FormDatePicker
              id="next-due"
              label="Next due date"
              value={dueDate}
              onChange={setDueDate}
            />
          </FormField>
          <DialogFooter>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button
              disabled={!dueDate || change.isPending}
              onClick={() =>
                dueDate &&
                change.mutate(dueDate, { onSuccess: () => setOpen(false) })
              }
            >
              {label}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Does not ask first, because the message afterwards offers Undo. */
function StopButton({ recurring }: Props) {
  const stop = useStopRecurringTask(recurring);
  return (
    <Button
      variant="secondary"
      aria-disabled={stop.isPending}
      onClick={() => !stop.isPending && stop.mutate()}
    >
      <SquareIcon />
      Stop repeating
    </Button>
  );
}
