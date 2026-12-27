import type { Option } from '@personal-assistant/shared';
import { useState } from 'react';
import { Field } from '@/components/field';
import { OptionLabel, OptionSheet } from '@/components/option-sheet';

export function OptionField<Value extends string | number | null>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: Value;
  options: Option<Value>[];
  disabled?: boolean;
  onChange: (value: Value) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  // The API may have a value that was added after this app was built.
  const selected: Option<Value> = options.find(
    (option) => option.value === value,
  ) ?? {
    value,
    label: 'Unknown',
  };
  const { label: text, spokenLabel = text } = selected;
  return (
    <>
      <Field
        label={label}
        value={value === null ? 'none' : spokenLabel}
        disabled={disabled}
        onPress={() => setIsOpen(true)}
      >
        <OptionLabel option={selected} />
      </Field>
      <OptionSheet
        title={label}
        value={value}
        options={options}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onChange={onChange}
      />
    </>
  );
}
