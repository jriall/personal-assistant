import type { Option } from '@personal-assistant/shared';
import { CheckIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '@/components/field';
import { Pill } from '@/components/pill';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

export function OptionField<Value extends string | null>({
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
  const selected = options.find((option) => option.value === value) ?? {
    value,
    label: 'Unknown',
  };
  return (
    <>
      <Field
        label={label}
        value={value === null ? 'none' : selected.label}
        disabled={disabled}
        onPress={() => setIsOpen(true)}
      >
        <OptionLabel option={selected} />
      </Field>
      <Sheet title={label} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <View role="radiogroup">
          {options.map((option) => (
            <Pressable
              key={option.value}
              role="radio"
              aria-checked={option.value === value}
              accessibilityLabel={option.value === null ? 'None' : option.label}
              className="min-h-14 flex-row items-center justify-between gap-4 px-6 active:bg-accent"
              onPress={() => {
                setIsOpen(false);
                if (option.value !== value) onChange(option.value);
              }}
            >
              <View className="shrink flex-row">
                <OptionLabel option={option} />
              </View>
              {option.value === value && (
                <CheckIcon size={20} color={colors.ring} />
              )}
            </Pressable>
          ))}
        </View>
      </Sheet>
    </>
  );
}

const OptionLabel = ({ option }: { option: Option<string | null> }) =>
  option.color ? (
    <Pill color={option.color} label={option.label} />
  ) : (
    <Text className="shrink">{option.label}</Text>
  );
