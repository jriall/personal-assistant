'use client';

import {
  EMPTY,
  formatDate,
  fromDate,
  toDate,
  upcomingShortcuts,
  type DateShortcut,
} from '@personal-assistant/shared';
import { addDays } from 'date-fns';
import { enGB } from 'date-fns/locale/en-GB';
import { CalendarIcon } from 'lucide-react';
import { useState, type ComponentProps, type KeyboardEvent } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { parseTypedDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

/**
 * A calendar that opens from a button, with a field for typing the date
 * instead. Other props go to the button.
 */
export function DatePicker({
  label,
  value,
  shortcuts = upcomingShortcuts,
  onChange,
  ...trigger
}: {
  /** Names the pop-up for screen readers. */
  label: string;
  /** A date without a time, as YYYY-MM-DD. */
  value: string | null;
  /** Three buttons beneath the calendar. */
  shortcuts?: DateShortcut[];
  onChange: (value: string | null) => void;
} & Omit<ComponentProps<typeof PopoverTrigger>, 'value' | 'onChange'>) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [month, setMonth] = useState<Date>();
  const [isRejected, setIsRejected] = useState(false);
  const typed = parseTypedDate(text);

  function start() {
    setText(value ? formatDate(value) : '');
    setMonth(value ? toDate(value) : new Date());
    setIsRejected(false);
    setOpen(true);
  }

  function finish(date: string | null) {
    if (date !== value) onChange(date);
    setOpen(false);
  }

  function onType(next: string) {
    setText(next);
    setIsRejected(false);
    const date = parseTypedDate(next);
    if (date) setMonth(toDate(date));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    // Otherwise the same key press clicks the button that takes focus next.
    event.preventDefault();
    if (typed === undefined) setIsRejected(true);
    else finish(typed);
  }

  return (
    <Popover
      // Like a dropdown, so that clicking away only closes it.
      modal
      open={open}
      onOpenChange={(isOpening, { reason }) => {
        if (isOpening) start();
        // A half-typed date is not a request to remove the saved one.
        else if (reason === 'escape-key' || typed === undefined) setOpen(false);
        else finish(typed);
      }}
    >
      <PopoverTrigger type="button" {...trigger} />
      <PopoverContent align="start" aria-label={label} className="w-68">
        <div className="flex gap-1.5">
          <Input
            aria-label="Date"
            aria-invalid={isRejected}
            autoComplete="off"
            placeholder="e.g. 3 Jul 2026"
            value={text}
            onFocus={(event) => event.target.select()}
            onChange={(event) => onType(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <Button
            variant="ghost"
            disabled={value === null}
            onClick={() => finish(null)}
          >
            Clear
          </Button>
        </div>
        {isRejected && (
          <p role="alert" className="text-destructive">
            Enter a date such as 3 Jul 2026
          </p>
        )}
        <Calendar
          mode="single"
          // Choosing the saved date again keeps it, instead of removing it.
          required
          locale={enGB}
          className="p-0 [--cell-size:--spacing(9)]"
          month={month}
          onMonthChange={setMonth}
          selected={typed ? toDate(typed) : undefined}
          onSelect={(date) => finish(fromDate(date))}
        />
        <div className="grid grid-cols-3 gap-1.5">
          {shortcuts.map(({ label, days }) => (
            <Button
              key={label}
              variant="outline"
              size="sm"
              onClick={() => finish(fromDate(addDays(new Date(), days)))}
            >
              {label}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** A date picker that looks like the other fields of a form. */
export const FormDatePicker = ({
  empty = EMPTY,
  className,
  ...props
}: Omit<ComponentProps<typeof DatePicker>, 'children' | 'className'> & {
  /** Shown when there is no date. */
  empty?: string;
  className?: string;
}) => (
  <DatePicker
    {...props}
    className={cn(
      buttonVariants({ variant: 'outline' }),
      'w-full justify-between border-input bg-card font-normal hover:bg-card aria-expanded:bg-card',
      className,
    )}
  >
    {props.value ? formatDate(props.value) : empty}
    <CalendarIcon className="text-muted-foreground" />
  </DatePicker>
);
