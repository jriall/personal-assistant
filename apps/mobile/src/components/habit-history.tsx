import type {
  Habit,
  HabitConsistency,
  HabitSpan,
} from '@personal-assistant/api-client';
import {
  describeConsistency,
  describeTarget,
  EMPTY,
  formatShare,
  formatShort,
  formatStreak,
  historyRanges,
  levelLabels,
  levelOf,
} from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ColumnChart } from '@/components/column-chart';
import { levelColors } from '@/components/habit-day-button';
import { HabitView } from '@/components/habit-view';
import { Segmented } from '@/components/segmented';
import { RowPressable } from '@/components/ui/row-pressable';
import { Text } from '@/components/ui/text';
import { useLoadedToday } from '@/hooks/use-loaded-today';
import { habitsHistoryQuery, habitsQuery } from '@/lib/api';
import { cn } from '@/lib/utils';

const ticks = [0, 0.5, 1].map((height) => ({
  height,
  label: formatShare(height),
}));

/** How consistent every active habit has been, together and one by one. */
export function HabitHistory() {
  const [weeks, setWeeks] = useState(12);
  const habitsLoad = useQuery(habitsQuery);
  const historyLoad = useQuery({
    ...habitsHistoryQuery(weeks),
    placeholderData: keepPreviousData,
  });
  const habits = useLoadedToday(habitsLoad).data?.filter(
    ({ archivedAt }) => archivedAt === null,
  );
  const history = useLoadedToday(historyLoad).data;
  // What is shown is still the last range while another is loading.
  const range = historyRanges.find(
    ({ value }) => value === history?.weeks.length,
  );
  const first = history?.weeks[0];
  return (
    <View className="flex-1">
      {/* Outside what may fail to load, so that another can be chosen. */}
      {!!habits?.length && (
        <View className="px-4 pt-4">
          <Segmented
            label="How far back"
            value={weeks}
            options={historyRanges}
            onChange={setWeeks}
          />
        </View>
      )}
      <HabitView
        name="your history"
        queries={[habitsLoad, historyLoad]}
        isLoaded={!!habits && !!history}
        empty={habits?.length === 0 && 'No habits yet.'}
      >
        {habits && history && (
          <View className={cn(historyLoad.isPlaceholderData && 'opacity-60')}>
            <View className="gap-6 p-4">
              <View accessible>
                {history.consistency !== null && (
                  <Text className="text-5xl font-semibold">
                    {formatShare(history.consistency)}
                  </Text>
                )}
                <Text className="text-lg">
                  {describeConsistency(history, range?.name ?? '')}
                </Text>
              </View>
              {first &&
                history.weeks.some(
                  ({ consistency }) => consistency !== null,
                ) && (
                  <ColumnChart
                    title="Daily and weekly habits, week by week"
                    columns={history.weeks.map(({ startsOn, consistency }) => ({
                      key: startsOn,
                      height: consistency,
                      isStrong: true,
                      value:
                        consistency === null ? EMPTY : formatShare(consistency),
                      label: `Week of ${formatShort(startsOn)}`,
                    }))}
                    ticks={ticks}
                    first={`Week of ${formatShort(first.startsOn)}`}
                    last="Last week"
                  />
                )}
            </View>
            <View
              role="region"
              aria-label="Each habit"
              className="border-t border-border"
            >
              {habits.map((habit) => (
                <HabitRow
                  key={habit.id}
                  habit={habit}
                  result={history.habits.find(
                    ({ habitId }) => habitId === habit.id,
                  )}
                />
              ))}
            </View>
            <Legend />
          </View>
        )}
      </HabitView>
    </View>
  );
}

/** A habit, which opens when tapped. */
function HabitRow({
  habit,
  result,
}: {
  habit: Habit;
  /** Missing for a habit that was only just added. */
  result: HabitConsistency | undefined;
}) {
  const router = useRouter();
  const target = describeTarget(habit);
  const spans = result?.spans ?? [];
  const facts = {
    Consistency: formatShare(result?.consistency ?? null),
    'Streak now': formatStreak(habit.progress.streak, habit),
    'Best streak': formatStreak(habit.progress.bestStreak, habit),
  };
  return (
    <RowPressable
      // The page of the habit says what each result was.
      accessibilityLabel={[
        habit.name,
        target,
        ...Object.entries(facts).map(([name, value]) => `${name} ${value}`),
      ].join(', ')}
      className="gap-2 border-b border-border px-4 py-3"
      onPress={() =>
        router.navigate({ pathname: '/habits/[id]', params: { id: habit.id } })
      }
    >
      <View>
        <Text className="font-medium">{habit.name}</Text>
        <Text className="text-sm text-muted-foreground">{target}</Text>
      </View>
      <View
        className={cn(
          'flex-row',
          // There is no room for more between the weeks of a year.
          spans.length > 26 ? 'gap-px' : 'gap-0.5',
        )}
      >
        {spans.map((span) => (
          <Span key={span.startsOn} span={span} habit={habit} />
        ))}
      </View>
      <View className="flex-row gap-3">
        {Object.entries(facts).map(([name, value]) => (
          <View key={name} className="flex-1">
            <Text className="text-xs text-muted-foreground">{name}</Text>
            <Text className="text-sm">{value}</Text>
          </View>
        ))}
      </View>
    </RowPressable>
  );
}

const openEdge = 'border border-dashed border-muted-foreground';
const pausedEdge = 'border border-input';

const Span = ({
  span: { share, isCurrent, isPaused },
  habit,
}: {
  span: HabitSpan;
  habit: Habit;
}) => (
  <View
    testID="span"
    className={cn(
      'h-6 flex-1 rounded-sm',
      share !== null
        ? levelColors[levelOf(share)]
        : isPaused
          ? pausedEdge
          : // Before it started, for example.
            'rounded-none border-b border-border',
      share !== null &&
        isCurrent &&
        // A week of days is never over early, even if all so far were met.
        (share < 1 || habit.targetPeriod === 'day') &&
        openEdge,
      // Otherwise the edge cannot be seen on the lightest green.
      share !== null && share >= 0.8 && 'border-background',
    )}
  />
);

const Legend = () => (
  <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1.5 p-4">
    <Text className="w-full text-sm text-muted-foreground">
      How much of the target was met:
    </Text>
    {levelLabels.map((label, level) => (
      <LegendItem key={label} label={label} className={levelColors[level]} />
    ))}
    <LegendItem label="Not over yet" className={openEdge} />
    <LegendItem label="Paused" className={pausedEdge} />
  </View>
);

const LegendItem = ({
  label,
  className,
}: {
  label: string;
  className?: string;
}) => (
  <View className="flex-row items-center gap-1.5">
    <View className={cn('size-4 rounded-sm', className)} />
    <Text className="text-sm text-muted-foreground">{label}</Text>
  </View>
);
