'use client';

import {
  EMPTY,
  formatDate,
  type DateShortcut,
  type Due,
  type Option,
} from '@personal-assistant/shared';
import { useRef, useState, type KeyboardEvent, type Ref } from 'react';
import { DatePicker } from '@/components/date-picker';
import { DueDate } from '@/components/due-date';
import { MultiSelect, OptionSelect } from '@/components/option-select';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

// `data-empty` marks what the card of an item leaves out.

// Only as wide as its content, because the space around it opens the row. On a
// touch screen it reaches into the space above and below, to be easier to tap
// without moving anything.
export const valueButton =
  'data-empty:text-muted-foreground -mx-1.5 rounded-md border-0 bg-transparent px-1.5 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:-my-1.5 pointer-coarse:py-3';

// Undoes the size and arrow that a dropdown has in a form.
const dropdown =
  'min-w-0 max-w-[calc(100%+0.75rem)] data-[size=default]:h-auto pointer-coarse:data-[size=default]:h-auto *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate [&>svg]:hidden';

// Puts the text being edited exactly where it was, at the same size.
const field =
  '-mx-1.5 h-auto pointer-coarse:h-auto w-[calc(100%+0.75rem)] rounded-md px-[5px] py-[3px] text-[length:inherit] leading-[inherit] md:text-[length:inherit] pointer-coarse:py-[5px]';

/** Swaps between showing a value and editing it, keeping keyboard focus. */
function useEditing() {
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [returnFocus, setReturnFocus] = useState(false);
  return {
    input,
    editing,
    returnFocus,
    open: () => setEditing(true),
    close: () => {
      // Someone who has already moved on should stay where they are.
      setReturnFocus(document.activeElement === input.current);
      setEditing(false);
    },
  };
}

export function TextCell({
  label,
  value,
  maxLength,
  className,
  linesMax,
  placeholder = EMPTY,
  isSaving,
  isOptional,
  onSave,
}: {
  label: string;
  value: string;
  maxLength: number;
  className?: string;
  /** Cuts long text short, such as `line-clamp-2`. */
  linesMax?: string;
  /** Shown while it is empty. */
  placeholder?: string;
  isSaving: boolean;
  /** Allows removing the text, which saves it as empty. */
  isOptional?: boolean;
  /** Calls `onSaved` once saved. After a failure, the typed text stays. */
  onSave: (value: string, onSaved: () => void) => void;
}) {
  const { input, editing, returnFocus, open, close } = useEditing();

  function save() {
    if (isSaving) return;
    const text = input.current?.value.trim();
    const isMissing = !text && !isOptional;
    if (text === undefined || isMissing || text === value) close();
    else onSave(text, close);
  }

  function onKeyDown(event: KeyboardEvent) {
    // Enter also confirms a word being composed, such as in Japanese.
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      save();
    }
    if (event.key === 'Escape' && !isSaving) close();
  }

  return editing ? (
    <Input
      ref={input}
      autoFocus
      aria-label={label}
      className={cn(field, 'font-medium', className)}
      autoComplete="off"
      maxLength={maxLength}
      readOnly={isSaving}
      defaultValue={value}
      onBlur={save}
      onKeyDown={onKeyDown}
    />
  ) : (
    <button
      type="button"
      autoFocus={returnFocus}
      aria-label={`${label}: ${value || 'none'}`}
      data-empty={value ? undefined : ''}
      className={cn(valueButton, 'font-medium wrap-anywhere', className)}
      onClick={open}
    >
      {linesMax ? (
        // Within the button, whose padding would show part of the next line.
        <span className={linesMax}>{value || placeholder}</span>
      ) : (
        value || placeholder
      )}
    </button>
  );
}

export function DateCell({
  label,
  value,
  due,
  isFull,
  shortcuts,
  isRequired,
  onSave,
}: {
  label: string;
  value: string | null;
  /** Shown instead of the date, for a date that something is due. */
  due?: Due | null;
  isFull?: boolean;
  shortcuts?: DateShortcut[];
  /** Whether the date can be changed but not removed. */
  isRequired?: boolean;
  onSave: (value: string | null) => void;
}) {
  return (
    <DatePicker
      label={label}
      value={value}
      shortcuts={shortcuts}
      isRequired={isRequired}
      onChange={onSave}
      aria-label={`${label}: ${due?.spokenLabel ?? (value ? formatDate(value) : 'none')}`}
      data-empty={value ? undefined : ''}
      className={cn(valueButton, 'whitespace-nowrap')}
    >
      {due ? (
        <DueDate due={due} isFull={isFull} />
      ) : value ? (
        formatDate(value)
      ) : (
        EMPTY
      )}
    </DatePicker>
  );
}

export function SelectCell<Value extends string | number | null>({
  ref,
  label,
  value,
  options,
  quiet,
  onSave,
}: {
  ref?: Ref<HTMLButtonElement>;
  label: string;
  value: Value;
  options: Option<Value>[];
  quiet?: string;
  onSave: (value: Value) => void;
}) {
  return (
    <OptionSelect
      ref={ref}
      aria-label={label}
      data-empty={value === null ? '' : undefined}
      className={cn(valueButton, dropdown)}
      value={value}
      options={options}
      quiet={quiet}
      onChange={onSave}
    />
  );
}

export const MultiSelectCell = ({
  label,
  onSave,
  ...props
}: {
  label: string;
  values: string[];
  options: Option<string>[];
  empty: string;
  onSave: (values: string[]) => void;
}) => (
  <MultiSelect
    {...props}
    aria-label={label}
    data-empty={props.values.length === 0 ? '' : undefined}
    className={cn(valueButton, dropdown)}
    onChange={onSave}
  />
);
