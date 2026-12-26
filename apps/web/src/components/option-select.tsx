'use client';

import type { Option } from '@personal-assistant/shared';
import type { ComponentProps } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Pill } from '@/components/pill';

/** A dropdown. Other props go to the button that opens it. */
export function OptionSelect<Value extends string | null>({
  value,
  options,
  onChange,
  ...trigger
}: {
  value: Value;
  options: Option<Value>[];
  onChange: (value: Value) => void;
} & Pick<
  ComponentProps<typeof SelectTrigger>,
  'id' | 'className' | 'aria-label' | 'disabled'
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
        <SelectValue>{chosen && <OptionLabel option={chosen} />}</SelectValue>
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
      </SelectContent>
    </Select>
  );
}

const OptionLabel = ({ option }: { option: Option<string | null> }) =>
  option.color ? (
    <Pill color={option.color}>{option.label}</Pill>
  ) : (
    option.label
  );
