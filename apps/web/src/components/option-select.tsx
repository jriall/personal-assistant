'use client';

import { EMPTY, type Option } from '@personal-assistant/shared';
import { useState, type ComponentProps } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Pill } from '@/components/pill';
import { Stars } from '@/components/stars';

/** A dropdown. Other props go to the button that opens it. */
export function OptionSelect<Value extends string | number | null>({
  value,
  options,
  count,
  quiet,
  onChange,
  ...trigger
}: {
  value: Value;
  options: Option<Value>[];
  /** Shown after each option, unless it returns undefined. */
  count?: (value: Value) => number | undefined;
  /** The value that the button shows without a colour, because it is usual. */
  quiet?: string;
  onChange: (value: Value) => void;
} & Pick<
  ComponentProps<typeof SelectTrigger>,
  'ref' | 'id' | 'className' | 'aria-label' | 'disabled'
>) {
  const chosen = options.find((option) => option.value === value);
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => {
        // Looked up because the component also types "nothing chosen" as null.
        const option = options.find((candidate) => candidate.value === next);
        if (option && option.value !== value) onChange(option.value);
      }}
    >
      <SelectTrigger {...trigger}>
        <SelectValue>
          {chosen && (
            <OptionLabel
              option={chosen}
              isQuiet={quiet !== undefined && value === quiet}
            />
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        className="bg-background"
        alignItemWithTrigger={false}
        align="start"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-pointer"
          >
            <OptionLabel option={option} />
            <OptionCount count={count?.(option.value)} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * A dropdown for choosing any number of options. It stays open while choosing,
 * and reports the choice once it closes. Other props go to its button.
 */
export function MultiSelect<Value extends string>({
  values,
  options,
  empty,
  summarise = listLabels,
  onChange,
  ...trigger
}: {
  values: Value[];
  options: Option<Value>[];
  /** Shown when there is nothing to choose from. */
  empty?: string;
  /** What the button says about the chosen options. */
  summarise?: (chosen: Option<Value>[]) => string;
  onChange: (values: Value[]) => void;
} & Pick<
  ComponentProps<typeof SelectTrigger>,
  'id' | 'className' | 'aria-label'
>) {
  // Null while it is closed.
  const [draft, setDraft] = useState<Value[] | null>(null);
  const shown = draft ?? values;
  const chosen = options.filter(({ value }) => shown.includes(value));

  function close() {
    setDraft(null);
    const isSame =
      draft?.length === values.length &&
      draft.every((value) => values.includes(value));
    if (draft && !isSame) onChange(draft);
  }

  return (
    <Select
      multiple
      value={shown}
      onValueChange={setDraft}
      onOpenChange={(isOpening) => (isOpening ? setDraft(values) : close())}
    >
      <SelectTrigger {...trigger}>
        <SelectValue>{summarise(chosen)}</SelectValue>
      </SelectTrigger>
      <SelectContent
        className="bg-background"
        alignItemWithTrigger={false}
        align="start"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-pointer"
          >
            <OptionLabel option={option} />
          </SelectItem>
        ))}
        {options.length === 0 && (
          <p className="px-1.5 py-1 text-sm text-muted-foreground">{empty}</p>
        )}
      </SelectContent>
    </Select>
  );
}

const OptionCount = ({ count }: { count: number | undefined }) =>
  count !== undefined && (
    <span className="-ml-1 text-muted-foreground">({count})</span>
  );

const listLabels = (chosen: Option<string>[]) =>
  chosen
    .map(({ label }) => label)
    .sort((a, b) => a.localeCompare(b))
    .join(', ') || EMPTY;

export const OptionLabel = ({
  option,
  isQuiet,
}: {
  option: Option<string | number | null>;
  isQuiet?: boolean;
}) =>
  isQuiet ? (
    // As high as a pill, so that changing it does not move the row.
    <span className="inline-block py-0.5 text-xs text-muted-foreground">
      {option.label}
    </span>
  ) : option.color ? (
    <Pill color={option.color}>{option.label}</Pill>
  ) : option.stars ? (
    <Stars count={option.stars} label={option.spokenLabel} />
  ) : (
    option.label
  );
