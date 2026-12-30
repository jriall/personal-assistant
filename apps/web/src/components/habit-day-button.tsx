import type {
  Habit,
  HabitDay,
  HabitDays,
} from '@personal-assistant/api-client';
import {
  describeHabitDay,
  formatToday,
  levelOf,
  parseAmount,
} from '@personal-assistant/shared';
import { CheckIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CreateForm, FormField } from '@/components/create-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useSetHabitDay } from '@/hooks/use-habit-mutations';
import { cn } from '@/lib/utils';

/** From none of the target to all of it. */
export const levelColors = [
  'bg-muted',
  'bg-level-1',
  'bg-level-2',
  'bg-level-3 text-background',
  'bg-pill-green text-background',
] as const;

// A day has little room, so 12,000 steps are "12K".
const shortNumber = new Intl.NumberFormat('en-GB', {
  notation: 'compact',
  maximumFractionDigits: 2,
  maximumSignificantDigits: 4,
});

/**
 * One day of a habit. Pressing it sets what the API says comes next, or asks
 * how much for a habit that counts an amount.
 */
export function HabitDayButton({
  habit,
  day,
  results,
  letter,
  label: shownLabel,
  isReadOnly = false,
}: {
  habit: Habit;
  day: HabitDay;
  results: HabitDays['results'];
  /** The day of the week, where there is no heading that says so. */
  letter?: string;
  /** Shown instead of what was recorded, such as the date in a calendar. */
  label?: string;
  /** Nothing can be recorded for an archived habit. */
  isReadOnly?: boolean;
}) {
  const save = useSetHabitDay(habit);
  const [isOpen, setIsOpen] = useState(false);
  const { date, amount, canRecord } = day;
  const isRest = canRecord && day.isPaused && amount === 0;
  const isToday = date === habit.progress.date;
  const label = describeHabitDay(day, habit, results);

  function content(): ReactNode {
    if (shownLabel) return shownLabel;
    if (isRest) return '–';
    if (amount === 0) return null;
    return habit.unit === null && day.share >= 1 ? (
      <CheckIcon aria-hidden strokeWidth={3} className="size-4" />
    ) : (
      shortNumber.format(amount)
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={`${habit.name}, ${label}`}
        title={label}
        disabled={!canRecord || isReadOnly}
        aria-disabled={save.isPending}
        className="group flex min-h-11 flex-col items-center justify-center rounded-lg outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-60"
        onClick={() => {
          if (save.isPending) return;
          if (habit.unit !== null) setIsOpen(true);
          else save.mutate({ date, amount: day.nextAmount, from: amount });
        }}
      >
        {letter && (
          <span
            aria-hidden
            className="text-[0.8rem] leading-5 text-muted-foreground wide:hidden"
          >
            {letter}
          </span>
        )}
        <span
          className={cn(
            'flex h-8 w-8.5 items-center justify-center rounded-lg text-[0.8rem] font-medium transition-colors',
            !canRecord
              ? 'border border-dashed text-muted-foreground'
              : isRest
                ? 'border text-muted-foreground'
                : levelColors[levelOf(day.share)],
            'group-enabled:group-hover:brightness-125',
            isToday && 'border-2 border-solid border-primary',
          )}
        >
          {content()}
        </span>
      </button>
      {habit.unit !== null && (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{habit.name}</DialogTitle>
              <DialogDescription>{formatToday(date)}</DialogDescription>
            </DialogHeader>
            <AmountForm
              habit={habit}
              day={day}
              onClose={() => setIsOpen(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** Starts afresh each time it opens, because closing it removes this. */
function AmountForm({
  habit,
  day: { date, amount: saved },
  onClose,
}: {
  habit: Habit;
  day: HabitDay;
  onClose: () => void;
}) {
  const save = useSetHabitDay(habit);
  const [text, setText] = useState(String(saved));
  const amount = parseAmount(text);

  const add = (change: number) =>
    setText(
      String(Math.max(0, Math.round(((amount ?? 0) + change) * 100) / 100)),
    );

  function submit() {
    if (amount === undefined) return;
    if (amount === saved) onClose();
    else save.mutate({ date, amount, from: saved }, { onSuccess: onClose });
  }

  return (
    <CreateForm
      submitLabel="Save"
      canSubmit={amount !== undefined && !save.isPending}
      onSubmit={submit}
    >
      <FormField id="amount" label={`How much (${habit.unit})`}>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Less"
            onClick={() => add(-habit.step)}
          >
            <MinusIcon />
          </Button>
          <Input
            id="amount"
            autoComplete="off"
            inputMode="decimal"
            className="text-center"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="More"
            onClick={() => add(habit.step)}
          >
            <PlusIcon />
          </Button>
        </div>
      </FormField>
    </CreateForm>
  );
}
