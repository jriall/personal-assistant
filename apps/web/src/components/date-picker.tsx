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
import {
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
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
  shortcuts,
  isRequired,
  onChange,
  ...trigger
}: {
  /** Names the pop-up for screen readers. */
  label: string;
  /** A date without a time, as YYYY-MM-DD. */
  value: string | null;
  /** Three buttons beneath the calendar. */
  shortcuts?: DateShortcut[];
  /** Whether the date can be changed but not removed. */
  isRequired?: boolean;
  onChange: (value: string | null) => void;
} & Omit<ComponentProps<typeof PopoverTrigger>, 'value' | 'onChange'>) {
  const [open, setOpen] = useState(false);
  return (
    <DatePopover
      label={label}
      value={value}
      shortcuts={shortcuts}
      isRequired={isRequired}
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      onChange={onChange}
    >
      <PopoverTrigger type="button" {...trigger} />
    </DatePopover>
  );
}

/**
 * Asks for a date that another change needs. Closing it without a date is how
 * to cancel that change.
 */
export const DatePrompt = ({
  onChoose,
  ...props
}: {
  /** Names the pop-up for screen readers. */
  label: string;
  /** Says why a date is needed. */
  reason: string;
  /** The field that was changed. The pop-up opens beside it. */
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  onChoose: (date: string) => void;
}) => (
  <DatePopover
    {...props}
    value={null}
    onChange={(date) => date && onChoose(date)}
  />
);

function DatePopover({
  label,
  reason,
  value,
  shortcuts = upcomingShortcuts,
  isRequired = reason !== undefined,
  anchor,
  open,
  onOpen,
  onClose,
  onChange,
  children,
}: {
  label: string;
  /** Why a date is needed, if it cannot be left empty. */
  reason?: string;
  value: string | null;
  shortcuts?: DateShortcut[];
  isRequired?: boolean;
  /** What to open beside, if not a trigger in `children`. */
  anchor?: RefObject<HTMLElement | null>;
  open: boolean;
  onOpen?: () => void;
  onClose: () => void;
  onChange: (value: string | null) => void;
  children?: ReactNode;
}) {
  const [wasOpen, setWasOpen] = useState(false);
  const [text, setText] = useState('');
  const [month, setMonth] = useState<Date>();
  const [isRejected, setIsRejected] = useState(false);
  const typed = parseTypedDate(text);

  // Starts afresh each time it opens.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setText(value ? formatDate(value) : '');
      setMonth(value ? toDate(value) : new Date());
      setIsRejected(false);
    }
  }

  function finish(date: string | null) {
    if (date !== value) onChange(date);
    onClose();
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
    if (typed === undefined || (isRequired && !typed)) setIsRejected(true);
    else finish(typed);
  }

  return (
    <Popover
      // Like a dropdown, so that clicking away only closes it.
      modal
      open={open}
      onOpenChange={(isOpening, { reason }) => {
        if (isOpening) onOpen?.();
        // A half-typed date is not a request to remove the saved one.
        else if (
          reason === 'escape-key' ||
          typed === undefined ||
          (isRequired && !typed)
        ) {
          onClose();
        } else finish(typed);
      }}
    >
      {children}
      <PopoverContent
        align="start"
        aria-label={label}
        // As wide as seven days and the space around them.
        className="w-68 pointer-coarse:w-82"
        anchor={anchor}
        finalFocus={anchor}
        // Covers the field on a phone with no room above or below it, instead of
        // going off the screen.
        sticky
      >
        {reason && <PopoverDescription>{reason}</PopoverDescription>}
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
          {isRequired ? (
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          ) : (
            <Button
              variant="ghost"
              disabled={value === null}
              onClick={() => finish(null)}
            >
              Clear
            </Button>
          )}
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
          // On a touch screen, each day also takes the gap between the weeks, so
          // that the calendar is hardly any higher and still fits.
          className="p-0 [--cell-size:--spacing(9)] pointer-coarse:[--cell-size:--spacing(11)] pointer-coarse:[&_.rdp-week]:mt-0"
          month={month}
          onMonthChange={setMonth}
          selected={typed ? toDate(typed) : undefined}
          onSelect={(date) => finish(fromDate(date))}
        />
        <div className="grid grid-cols-3 gap-1.5">
          {shortcuts.map(({ label, days }) => (
            <Button
              key={label}
              variant="secondary"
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
