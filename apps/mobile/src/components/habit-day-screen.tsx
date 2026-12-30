import type { Habit } from '@personal-assistant/api-client';
import {
  changeAmount,
  formatToday,
  parseAmount,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { MinusIcon, PlusIcon, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { DetailsPlaceholder } from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { LeaveForm } from '@/components/leave-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useLoadedToday } from '@/hooks/use-loaded-today';
import { habitsQuery } from '@/lib/api';
import { setDay } from '@/lib/habit-changes';
import { colors } from '@/lib/theme';

/**
 * Asks how much of a habit was done on a day. A screen and not a sheet, because
 * the keyboard would cover a sheet.
 */
export function HabitDayScreen() {
  const { id, date, amount } = useLocalSearchParams<{
    id: string;
    date: string;
    /** What the day has now. */
    amount: string;
  }>();
  const habits = useQuery(habitsQuery);
  const habit = useLoadedToday(habits).data?.find((found) => found.id === id);
  return habit ? (
    <AmountForm habit={habit} date={date} saved={Number(amount)} />
  ) : (
    <DetailsPlaceholder kind="habit" queries={[habits]} />
  );
}

function AmountForm({
  habit,
  date,
  saved,
}: {
  habit: Habit;
  date: string;
  saved: number;
}) {
  const { mutate, isPending, isSuccess } = useItemChange();
  const [text, setText] = useState(String(saved));
  const amount = parseAmount(text);
  const label = `How much (${habit.unit})`;

  function submit() {
    if (amount === undefined) return;
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate(setDay(habit, { date, amount, from: saved }));
  }

  return (
    <FormScreen>
      <View className="gap-1">
        <Text role="heading" className="text-2xl font-semibold">
          {habit.name}
        </Text>
        <Text className="text-muted-foreground">{formatToday(date)}</Text>
      </View>
      <View className="gap-2">
        <Text className="text-sm font-medium">{label}</Text>
        <View className="flex-row items-center gap-3">
          <StepButton
            label="Less"
            icon={MinusIcon}
            onPress={() => setText(changeAmount(text, -habit.step))}
          />
          <Input
            accessibilityLabel={label}
            keyboardType="decimal-pad"
            selectTextOnFocus
            className="flex-1 text-center"
            value={text}
            // Some keyboards only have a comma.
            onChangeText={(typed) => setText(typed.replace(',', '.'))}
          />
          <StepButton
            label="More"
            icon={PlusIcon}
            onPress={() => setText(changeAmount(text, habit.step))}
          />
        </View>
      </View>
      <Button
        disabled={
          amount === undefined || amount === saved || isPending || isSuccess
        }
        onPress={submit}
      >
        <Text>{isPending ? 'Saving…' : 'Save'}</Text>
      </Button>
      <LeaveForm
        item="habit"
        hasText={amount !== saved}
        isSaved={isSuccess}
        isNew={false}
      />
    </FormScreen>
  );
}

const StepButton = ({
  label,
  icon: Icon,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    className="size-12 items-center justify-center rounded-md bg-muted active:bg-accent"
    onPress={onPress}
  >
    <Icon size={20} color={colors.foreground} />
  </Pressable>
);
