import { EMPTY, type Option } from '@personal-assistant/shared';
import { SquareCheckIcon, SquareIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/**
 * A property that can have any number of values. Its sheet stays open while
 * choosing, and reports the choice once it closes.
 */
export function MultiOptionField({
  label,
  values,
  options,
  empty,
  trailing,
  onChange,
}: {
  label: string;
  values: string[];
  options: Option<string>[];
  /** Shown when there is nothing to choose from. */
  empty: string;
  /** A button at the end of the row, for something else. */
  trailing?: ReactNode;
  onChange: (values: string[]) => void;
}) {
  // Null while the sheet is closed.
  const [draft, setDraft] = useState<string[] | null>(null);
  const chosen = draft ?? values;
  const names = options
    .filter(({ value }) => values.includes(value))
    .map((option) => option.label)
    .sort((a, b) => a.localeCompare(b))
    .join(', ');

  function close() {
    setDraft(null);
    const isSame =
      draft?.length === values.length &&
      draft.every((value) => values.includes(value));
    if (draft && !isSame) onChange(draft);
  }

  return (
    <>
      <Field
        label={label}
        value={names || 'none'}
        onPress={() => setDraft(values)}
        trailing={trailing}
      >
        <Text className={cn('shrink', !names && 'text-muted-foreground')}>
          {names || EMPTY}
        </Text>
      </Field>
      <Sheet
        title={label}
        action={
          <Button variant="ghost" onPress={close}>
            <Text>Done</Text>
          </Button>
        }
        isOpen={draft !== null}
        onClose={close}
      >
        {options.map(({ value, label }) => {
          const isChosen = chosen.includes(value);
          const Icon = isChosen ? SquareCheckIcon : SquareIcon;
          return (
            <Pressable
              key={value}
              role="checkbox"
              aria-checked={isChosen}
              accessibilityLabel={label}
              className="min-h-14 flex-row items-center gap-4 px-6 active:bg-accent"
              onPress={() =>
                setDraft(
                  isChosen
                    ? chosen.filter((other) => other !== value)
                    : [...chosen, value],
                )
              }
            >
              <Icon
                size={20}
                color={isChosen ? colors.ring : colors.mutedForeground}
              />
              <Text className="shrink">{label}</Text>
            </Pressable>
          );
        })}
        {options.length === 0 && (
          <View className="px-6 py-4">
            <Text className="text-muted-foreground">{empty}</Text>
          </View>
        )}
      </Sheet>
    </>
  );
}
