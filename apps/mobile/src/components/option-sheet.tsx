import { EMPTY, type Option } from '@personal-assistant/shared';
import { CheckIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Pill } from '@/components/pill';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

/** Counts the items that an option would show, or undefined if not known. */
export type CountItems<Value> = (value: Value) => number | undefined;

/** A sheet for choosing one option, which closes it. */
export const OptionSheet = <Value extends string | number | null>({
  title,
  value,
  options,
  count,
  isOpen,
  onClose,
  onChange,
}: {
  title: string;
  value: Value;
  options: Option<Value>[];
  count?: CountItems<Value>;
  isOpen: boolean;
  onClose: () => void;
  onChange: (value: Value) => void;
}) => (
  <Sheet title={title} isOpen={isOpen} onClose={onClose}>
    <OptionList
      value={value}
      options={options}
      count={count}
      onChoose={(chosen) => {
        onClose();
        if (chosen !== value) onChange(chosen);
      }}
    />
  </Sheet>
);

export const OptionList = <Value extends string | number | null>({
  value,
  options,
  count,
  onChoose,
}: {
  value: Value;
  options: Option<Value>[];
  count?: CountItems<Value>;
  onChoose: (value: Value) => void;
}) => (
  <View role="radiogroup">
    {options.map((option) => {
      const total = count?.(option.value);
      const name =
        option.label === EMPTY ? 'None' : (option.spokenLabel ?? option.label);
      return (
        <Pressable
          key={option.value}
          role="radio"
          aria-checked={option.value === value}
          accessibilityLabel={total === undefined ? name : `${name}, ${total}`}
          className="min-h-14 flex-row items-center justify-between gap-4 px-6 active:bg-accent"
          onPress={() => onChoose(option.value)}
        >
          <View className="shrink flex-row">
            <OptionLabel option={option} />
          </View>
          <View className="flex-row items-center gap-3">
            {total !== undefined && (
              <Text className="text-muted-foreground">{total}</Text>
            )}
            {/* Keeps its space, so that the counts line up. */}
            <View className="w-5">
              {option.value === value && (
                <CheckIcon size={20} color={colors.ring} />
              )}
            </View>
          </View>
        </Pressable>
      );
    })}
  </View>
);

export const OptionLabel = ({
  option,
}: {
  option: Option<string | number | null>;
}) =>
  option.color ? (
    <Pill color={option.color} label={option.label} />
  ) : (
    <Text className="shrink">{option.label}</Text>
  );
