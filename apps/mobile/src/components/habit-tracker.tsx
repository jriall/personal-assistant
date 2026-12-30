import type { Habit, HabitDays } from '@personal-assistant/api-client';
import {
  describeTarget,
  describeWeek,
  errorMessage,
  formatShare,
  formatShort,
  formatStreak,
  groupHabits,
  summariseHabits,
  toDate,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { FlameIcon } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { HabitDayButton } from '@/components/habit-day-button';
import { HabitRing } from '@/components/habit-ring';
import { HabitView } from '@/components/habit-view';
import { ListRow } from '@/components/list-row';
import { PeriodButton } from '@/components/period-button';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { useLoadedToday } from '@/hooks/use-loaded-today';
import { useToday } from '@/hooks/use-today';
import { habitDaysQuery, habitsQuery } from '@/lib/api';
import { weekRange } from '@/lib/habits';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Every active habit, with a week of days to fill in. */
export function HabitTracker() {
  const today = useToday();
  const [weeksAgo, setWeeksAgo] = useState(0);
  const { range } = weekRange(today, weeksAgo);
  const habitsLoad = useQuery(habitsQuery);
  const daysLoad = useQuery(habitDaysQuery(range));
  const habits = useLoadedToday(habitsLoad);
  const days = useLoadedToday(daysLoad);
  const active = habits.data?.filter(({ archivedAt }) => archivedAt === null);
  return (
    <HabitView
      name="your habits"
      // A week that cannot be loaded says so below, so that the others can
      // still be reached.
      queries={days.data ? [habitsLoad, daysLoad] : [habitsLoad]}
      isLoaded={active !== undefined}
      empty={active?.length === 0 && 'No habits yet.'}
      onRefresh={() => daysLoad.refetch()}
    >
      {active && (
        <>
          <Text className="px-4 pt-4 text-lg">{summariseHabits(active)}</Text>
          <View className="flex-row items-center px-1 pt-1">
            <PeriodButton
              to="previous"
              period="week"
              disabled={active.every(
                ({ startedOn }) => startedOn >= range.from,
              )}
              onPress={() => setWeeksAgo(weeksAgo + 1)}
            />
            <Text
              role="heading"
              accessibilityLiveRegion="polite"
              className="flex-1 text-center font-medium"
            >
              {`${weeksAgo === 0 ? 'This week, ' : ''}${formatShort(range.from)} to ${formatShort(range.to)}`}
            </Text>
            <PeriodButton
              to="next"
              period="week"
              disabled={weeksAgo === 0}
              onPress={() => setWeeksAgo(weeksAgo - 1)}
            />
          </View>
          {daysLoad.error && !days.data && (
            <Text role="alert" className="px-4 text-sm text-destructive">
              {`Could not load this week. ${errorMessage(daysLoad.error)}`}
            </Text>
          )}
          {groupHabits(active).map((group) => (
            <View key={group.title} role="region" aria-label={group.title}>
              <Text
                role="heading"
                className="border-b border-border px-4 pt-4 pb-2 text-sm text-muted-foreground"
              >
                {group.title}
              </Text>
              {group.habits.map((habit) => (
                <ListRow key={habit.id} isNew={false} canSlide>
                  <HabitRow
                    habit={habit}
                    week={days.data?.find(
                      ({ habitId }) => habitId === habit.id,
                    )}
                    isThisWeek={weeksAgo === 0}
                    canRecord={habits.canRecord}
                    canRecordDays={habits.canRecord && days.canRecord}
                  />
                </ListRow>
              ))}
            </View>
          ))}
          <Text className="px-4 pt-4 text-sm text-muted-foreground">
            Press any day to fill in something you forgot. Consistency, the
            percentage, is how much of each target you met over the last 12
            weeks, so one missed day lowers it a little and never resets it.
            Time when a habit is paused does not count.
          </Text>
        </>
      )}
    </HabitView>
  );
}

function HabitRow({
  habit,
  week,
  isThisWeek,
  canRecord,
  canRecordDays,
}: {
  habit: Habit;
  /** Undefined while it is loading. */
  week: HabitDays | undefined;
  isThisWeek: boolean;
  canRecord: boolean;
  canRecordDays: boolean;
}) {
  const router = useRouter();
  const { streak, consistency } = habit.progress;
  const progress = describeWeek(habit, week?.results ?? [], isThisWeek);
  const target = describeTarget(habit);
  const streakText = formatStreak(streak, habit);
  return (
    <View className="border-b border-border bg-background pt-2 pb-1">
      <View className="flex-row">
        <HabitRing habit={habit} canRecord={canRecord} />
        <RowPressable
          accessibilityLabel={[
            habit.name,
            target,
            progress.text,
            `streak ${streakText}`,
            `consistency ${formatShare(consistency)}`,
          ].join(', ')}
          className="flex-1 py-2 pr-4"
          onPress={() =>
            router.navigate({
              pathname: '/habits/[id]',
              params: { id: habit.id },
            })
          }
        >
          <View className="flex-row gap-3">
            <Text className="flex-1 font-medium">{habit.name}</Text>
            <View className="h-6 flex-row items-center gap-1">
              <FlameIcon
                size={16}
                color={
                  streak === 0 ? colors.mutedForeground : colors.foreground
                }
              />
              <Text
                className={cn(
                  'text-sm',
                  streak === 0 && 'text-muted-foreground',
                )}
              >
                {streakText}
              </Text>
            </View>
            <Text className="text-sm leading-6">
              {formatShare(consistency)}
            </Text>
          </View>
          <View className="flex-row flex-wrap justify-between gap-x-3">
            <Text className="text-sm text-muted-foreground">{target}</Text>
            <Text className="text-sm">{progress.text}</Text>
          </View>
          <ProgressBar share={progress.share} />
        </RowPressable>
      </View>
      {/* As high as the days while they load. */}
      <View className="min-h-13 flex-row px-2">
        {week?.days.map((day) => (
          <HabitDayButton
            key={day.date}
            habit={habit}
            day={day}
            results={week.results}
            letter={format(toDate(day.date), 'EEEEE')}
            canRecord={canRecordDays}
          />
        ))}
      </View>
    </View>
  );
}

function ProgressBar({ share }: { share: number }) {
  const isMotionReduced = useReducedMotion();
  return (
    <View className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
      <Animated.View
        style={{
          height: '100%',
          borderRadius: 2,
          backgroundColor: colors.green,
          width: `${share * 100}%`,
          transitionProperty: 'width',
          // Transitions ignore the phone's reduced motion setting.
          transitionDuration: isMotionReduced ? 0 : 200,
          transitionTimingFunction: 'ease-out',
        }}
      />
    </View>
  );
}
