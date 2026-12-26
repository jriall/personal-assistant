'use client';

import type { ComponentProps } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Option } from '@/lib/options';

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
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-pointer"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
