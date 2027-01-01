import type { Option } from '@personal-assistant/shared';
import { useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Field } from '@/components/field';
import { OpenButton } from '@/components/open-button';
import { OptionLabel, OptionSheet } from '@/components/option-sheet';

export function OptionField<Value extends string | number | null>({
  label,
  value,
  options,
  disabled,
  href,
  isBoxed,
  isShared,
  trailing,
  onChange,
}: {
  label: string;
  value: Value;
  options: Option<Value>[];
  disabled?: boolean;
  /** Where the value itself is, which adds a button to open it. */
  href?: Href;
  /** Looks like a text input, for a form that has some. */
  isBoxed?: boolean;
  /** Shares a line with another, so a long value is cut short. */
  isShared?: boolean;
  /** At the end of the row, instead of the button to open it. */
  trailing?: ReactNode;
  onChange: (value: Value) => void;
}) {
  const router = useRouter();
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
        isBoxed={isBoxed}
        isShared={isShared}
        onPress={() => setIsOpen(true)}
        trailing={
          href ? (
            <OpenButton name={text} onPress={() => router.navigate(href)} />
          ) : (
            trailing
          )
        }
      >
        <OptionLabel option={selected} isOneLine={isShared} />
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
