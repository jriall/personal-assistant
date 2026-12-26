'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { OptionSelect } from '@/components/option-select';
import { Input } from '@/components/ui/input';
import { EMPTY, type Option } from '@/lib/options';
import { formatDate } from '@/lib/tasks';
import { cn } from '@/lib/utils';

// Only as wide as its content, because the space around it opens the row.
const content =
  '-mx-1.5 rounded-md border-0 bg-transparent px-1.5 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring';

// Puts the text being edited exactly where it was, at the same size.
const field =
  '-mx-1.5 h-auto w-[calc(100%+0.75rem)] rounded-md px-[5px] py-[3px] text-[length:inherit] leading-[inherit] md:text-[length:inherit]';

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
  isSaving,
  onSave,
}: {
  label: string;
  value: string;
  maxLength: number;
  className?: string;
  isSaving: boolean;
  /** Calls `onSaved` once saved. After a failure, the typed text stays. */
  onSave: (value: string, onSaved: () => void) => void;
}) {
  const { input, editing, returnFocus, open, close } = useEditing();

  function save() {
    if (isSaving) return;
    const text = input.current?.value.trim();
    if (!text || text === value) close();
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
      aria-label={`${label}: ${value}`}
      className={cn(content, 'font-medium wrap-anywhere', className)}
      onClick={open}
    >
      {value}
    </button>
  );
}

export function DateCell({
  label,
  value,
  isOverdue,
  onSave,
}: {
  label: string;
  value: string | null;
  isOverdue: boolean;
  onSave: (value: string | null) => void;
}) {
  const { input, editing, returnFocus, open, close } = useEditing();
  const isTyping = useRef(false);

  function save() {
    const field = input.current;
    // A half-typed date is not a request to remove the saved one.
    const date = field?.validity.valid ? field.value || null : value;
    if (date !== value) onSave(date);
    close();
  }

  function onKeyDown(event: KeyboardEvent) {
    isTyping.current = true;
    if (event.key === 'Enter') {
      // Otherwise the same key press clicks the button that takes focus next.
      event.preventDefault();
      save();
    }
    if (event.key === 'Escape') close();
  }

  return editing ? (
    <Input
      ref={input}
      type="date"
      autoFocus
      aria-label={label}
      // Typing "2026" passes through the year 2.
      min="2000-01-01"
      max="9999-12-31"
      className={cn(field, 'max-w-40')}
      defaultValue={value ?? ''}
      onPointerDown={() => (isTyping.current = false)}
      onKeyDown={onKeyDown}
      // Every key changes the date while typing, so only a date picked from
      // the calendar is saved straight away.
      onChange={() => !isTyping.current && save()}
      onBlur={save}
    />
  ) : (
    <button
      type="button"
      autoFocus={returnFocus}
      aria-label={`${label}: ${value ? formatDate(value) : 'none'}`}
      className={cn(
        content,
        'whitespace-nowrap',
        isOverdue && 'text-destructive',
      )}
      onClick={() => {
        isTyping.current = false;
        open();
      }}
    >
      {value ? formatDate(value) : EMPTY}
      {isOverdue && <span className="ml-2 font-medium">Overdue</span>}
    </button>
  );
}

export function SelectCell<Value extends string | null>({
  label,
  value,
  options,
  onSave,
}: {
  label: string;
  value: Value;
  options: Option<Value>[];
  onSave: (value: Value) => void;
}) {
  return (
    <OptionSelect
      aria-label={label}
      className={cn(
        content,
        'max-w-[calc(100%+0.75rem)] data-[size=default]:h-auto *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate [&>svg]:hidden',
      )}
      value={value}
      options={options}
      onChange={onSave}
    />
  );
}
