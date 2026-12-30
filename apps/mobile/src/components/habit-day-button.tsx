import type {
  Habit,
  HabitDay,
  HabitDays,
} from '@personal-assistant/api-client';
import {
  describeHabitDay,
  formatShortAmount,
  levelOf,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { CheckIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { setDay } from '@/lib/habit-changes';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** From none of the target to all of it. */
export const levelColors = [
  'bg-muted',
  'bg-level-1',
  'bg-level-2',
  'bg-level-3',
  'bg-pill-green',
] as const;

/**
 * One day of a habit. Pressing it sets what the API says comes next, or asks
 * how much for a habit that counts an amount.
 */
export function HabitDayButton({
  habit,
  day,
  results,
  letter,
  label,
  canRecord,
}: {
  habit: Habit;
  day: HabitDay;
  results: HabitDays['results'];
  /** The day of the week, where there is no heading that says so. */
  letter?: string;
  /** Shown instead of what was recorded, such as the date in a calendar. */
  label?: string;
  /** False for an old copy, and for a habit that is archived. */
  canRecord: boolean;
}) {
  const router = useRouter();
  const { mutate, isPending } = useItemChange();
  const { date, amount } = day;
  const isRest = day.canRecord && day.isPaused && amount === 0;
  const isToday = date === habit.progress.date;
  const level = levelOf(day.share);
  const isLight = day.canRecord && !isRest && level >= 3;

  function press() {
    if (habit.unit === null) {
      mutate(setDay(habit, { date, amount: day.nextAmount, from: amount }));
    } else {
      router.navigate({
        pathname: '/habits/[id]/days/[date]',
        params: { id: habit.id, date, amount: String(amount) },
      });
    }
  }

  function content() {
    if (label === undefined && !isRest && amount === 0) return null;
    if (
      label === undefined &&
      !isRest &&
      habit.unit === null &&
      day.share >= 1
    ) {
      return (
        <CheckIcon
          size={16}
          strokeWidth={3}
          color={isLight ? colors.background : colors.foreground}
        />
      );
    }
    return (
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className={cn(
          'text-xs font-medium',
          isLight && 'text-background',
          (isRest || !day.canRecord) && 'text-muted-foreground',
        )}
      >
        {label ?? (isRest ? '–' : formatShortAmount(amount))}
      </Text>
    );
  }

  return (
    <Pressable
      role="button"
      accessibilityLabel={`${habit.name}, ${describeHabitDay(day, habit, results)}`}
      disabled={!day.canRecord || !canRecord || isPending}
      className={cn(
        'min-h-12 flex-1 items-center justify-center rounded-lg active:bg-accent',
        isPending && 'opacity-60',
      )}
      onPress={press}
    >
      {letter && (
        <Text className="text-xs text-muted-foreground">{letter}</Text>
      )}
      <View
        className={cn(
          'h-8 w-9 items-center justify-center rounded-lg px-0.5',
          !day.canRecord
            ? 'border border-dashed border-border'
            : isRest
              ? 'border border-border'
              : levelColors[level],
          isToday && 'border-2 border-solid border-primary',
        )}
      >
        {content()}
      </View>
    </Pressable>
  );
}
