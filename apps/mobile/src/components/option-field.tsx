import type { Option } from '@personal-assistant/shared';
import { useRouter, type Href } from 'expo-router';
import { ArrowUpRightIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Field } from '@/components/field';
import { OptionLabel, OptionSheet } from '@/components/option-sheet';
import { colors } from '@/lib/theme';

export function OptionField<Value extends string | number | null>({
  label,
  value,
  options,
  disabled,
  href,
  isBoxed,
  isShared,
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
          href && (
            <Pressable
              role="button"
              accessibilityLabel={`Open ${text}`}
              className="size-12 items-center justify-center rounded-full active:bg-accent"
              onPress={() => router.navigate(href)}
            >
              <ArrowUpRightIcon size={20} color={colors.mutedForeground} />
            </Pressable>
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
