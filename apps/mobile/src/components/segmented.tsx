import type { Option } from '@personal-assistant/shared';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A few short choices side by side, where all of them can be seen. */
export const Segmented = <Value extends string | number>({
  label,
  value,
  options,
  isLarge = false,
  onChange,
}: {
  label: string;
  value: Value;
  options: Option<Value>[];
  /** For a main property of a page. Each choice is as wide as its words. */
  isLarge?: boolean;
  onChange: (value: Value) => void;
}) => (
  <View
    role="radiogroup"
    aria-label={label}
    className={cn(
      'flex-row p-1',
      isLarge
        ? 'gap-1 rounded-xl border border-border bg-background'
        : 'rounded-lg bg-muted',
    )}
  >
    {options.map((option) => {
      const isChosen = option.value === value;
      return (
        <Pressable
          key={option.value}
          role="radio"
          aria-checked={isChosen}
          accessibilityLabel={option.label}
          // Makes it 48 high to tap, Android's minimum.
          hitSlop={isLarge ? { top: 2, bottom: 2 } : { top: 6, bottom: 6 }}
          className={cn(
            'items-center justify-center',
            isLarge ? 'h-11 grow rounded-lg px-2' : 'h-9 flex-1 rounded-md',
            isChosen
              ? isLarge
                ? 'bg-secondary'
                : 'bg-background'
              : 'active:bg-accent',
          )}
          onPress={() => onChange(option.value)}
        >
          <Text
            className={cn(
              'text-sm',
              isLarge && 'font-medium',
              !isChosen && 'text-muted-foreground',
            )}
          >
            {option.label}
          </Text>
        </Pressable>
      );
    })}
  </View>
);
