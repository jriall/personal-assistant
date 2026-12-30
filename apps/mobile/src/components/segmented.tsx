import type { Option } from '@personal-assistant/shared';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A few short choices side by side, where all of them can be seen. */
export const Segmented = <Value extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: Option<Value>[];
  onChange: (value: Value) => void;
}) => (
  <View
    role="radiogroup"
    aria-label={label}
    className="flex-row rounded-lg bg-muted p-1"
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
          hitSlop={{ top: 6, bottom: 6 }}
          className={cn(
            'h-9 flex-1 items-center justify-center rounded-md',
            isChosen ? 'bg-background' : 'active:bg-accent',
          )}
          onPress={() => onChange(option.value)}
        >
          <Text className={cn('text-sm', !isChosen && 'text-muted-foreground')}>
            {option.label}
          </Text>
        </Pressable>
      );
    })}
  </View>
);
