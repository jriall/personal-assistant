import type {
  Habit,
  HabitDay,
  HabitResult,
} from '@personal-assistant/api-client';
import {
  countLabel,
  describePress,
  describeResult,
  describeTarget,
  errorMessage,
  formatAmount,
  formatMonth,
  formatShare,
  formatShort,
  formatStreak,
  formatToday,
  monthOf,
  toDate,
  weekOf,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { format, getISODay } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  EllipsisVerticalIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ColumnChart } from '@/components/column-chart';
import {
  ArchiveButton,
  DetailsPlaceholder,
  ItemHeader,
  Times,
} from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { HabitDayButton } from '@/components/habit-day-button';
import { HeaderButton } from '@/components/header-buttons';
import { PeriodButton } from '@/components/period-button';
import { RefreshError } from '@/components/refresh-error';
import { Button } from '@/components/ui/button';
import { Sheet, SheetButton } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useLoadedToday } from '@/hooks/use-loaded-today';
import { useSetHabitDay } from '@/hooks/use-set-habit-day';
import { daysOfHabitQuery, habitResultsQuery, habitsQuery } from '@/lib/api';
import { pause, resume } from '@/lib/habit-changes';
import { colors } from '@/lib/theme';

/** A habit, with its results over time and a month of days to fill in. */
export function HabitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The list holds every habit, so there is no need to ask for this one.
  const habits = useQuery(habitsQuery);
  const { data, canRecord } = useLoadedToday(habits);
  const habit = data?.find((found) => found.id === id);
  return habit ? (
    <Details
      key={id}
      habit={habit}
      canRecord={canRecord}
      notice={<RefreshError name="this habit" queries={[habits]} />}
    />
  ) : (
    <DetailsPlaceholder kind="habit" queries={[habits]} />
  );
}

const Details = ({
  habit,
  canRecord,
  notice,
}: {
  habit: Habit;
  /** False for an old copy, which could replace newer changes. */
  canRecord: boolean;
  notice: ReactNode;
}) => (
  <FormScreen>
    <ItemHeader
      kind="habit"
      item={habit}
      button={<HeaderActions habit={habit} canEdit={canRecord} />}
    />
    {notice}
    <View className="gap-1">
      <Text role="heading" className="text-2xl font-semibold">
        {habit.name}
      </Text>
      <Text>{describeTarget(habit)}</Text>
      {habit.reason && (
        <Text className="text-muted-foreground">{habit.reason}</Text>
      )}
    </View>
    {!habit.archivedAt &&
      (habit.pausedOn ? (
        <Paused habit={habit} since={habit.pausedOn} />
      ) : (
        <PressButton habit={habit} canRecord={canRecord} />
      ))}
    <Facts habit={habit} />
    <ResultsChart habit={habit} />
    <Month habit={habit} canRecord={canRecord && !habit.archivedAt} />
    <Times item={habit} />
  </FormScreen>
);

function HeaderActions({ habit, canEdit }: { habit: Habit; canEdit: boolean }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const { mutate, isPending } = useItemChange();
  const archive = <ArchiveButton kind="habit" item={habit} />;
  if (habit.archivedAt) return archive;
  return (
    <View className="flex-row">
      <HeaderButton
        label="Edit"
        icon={PencilIcon}
        disabled={!canEdit}
        onPress={() =>
          router.navigate({
            pathname: '/habits/[id]/edit',
            params: { id: habit.id },
          })
        }
      />
      {archive}
      {/* One that is paused has a button to resume it instead. */}
      {!habit.pausedOn && (
        <>
          <HeaderButton
            label="More"
            icon={EllipsisVerticalIcon}
            disabled={isPending}
            onPress={() => setIsOpen(true)}
          />
          <Sheet
            title={habit.name}
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
          >
            <SheetButton
              icon={PauseIcon}
              label="Pause"
              description="Keeps your streak. Paused time does not count"
              onPress={() => {
                setIsOpen(false);
                mutate(pause(habit.id));
              }}
            />
          </Sheet>
        </>
      )}
    </View>
  );
}

function Paused({ habit, since }: { habit: Habit; since: string }) {
  const { mutate, isPending } = useItemChange();
  return (
    <View className="gap-3">
      <Text>
        {`Paused since ${formatToday(since)}. ${habit.progress.streak > 0 ? 'Your streak is kept, and paused' : 'Paused'} time does not count.`}
      </Text>
      <Button
        variant="secondary"
        className="self-start"
        disabled={isPending}
        onPress={() => mutate(resume(habit.id))}
      >
        <PlayIcon size={16} color={colors.foreground} />
        <Text>Resume</Text>
      </Button>
    </View>
  );
}

function PressButton({
  habit,
  canRecord,
}: {
  habit: Habit;
  canRecord: boolean;
}) {
  const { set, isPending } = useSetHabitDay(habit);
  const { date, todayAmount, nextAmount } = habit.progress;
  return (
    <Button
      variant={nextAmount === 0 ? 'secondary' : 'default'}
      // The same size, so that nothing below moves once it is done.
      size="default"
      disabled={!canRecord || isPending}
      onPress={() => set({ date, amount: nextAmount, from: todayAmount })}
    >
      <Text>{describePress(habit)}</Text>
    </Button>
  );
}

function Facts({ habit }: { habit: Habit }) {
  const { streak, bestStreak, consistency, total } = habit.progress;
  const facts = {
    Streak: formatStreak(streak, habit),
    'Best streak': formatStreak(bestStreak, habit),
    'Consistency, last 12 weeks': formatShare(consistency),
    [habit.unit === null ? 'Times done' : 'In total']: formatAmount(
      total,
      habit.unit,
    ),
  };
  return (
    <View className="flex-row flex-wrap gap-y-4 border-y border-border py-4">
      {Object.entries(facts).map(([name, value]) => (
        <View
          key={name}
          accessible
          accessibilityLabel={`${name}: ${value}`}
          className="w-1/2 pr-3"
        >
          <Text className="text-sm text-muted-foreground">{name}</Text>
          <Text className="text-2xl font-semibold">{value}</Text>
        </View>
      ))}
    </View>
  );
}

const shortLabel = ({ period, startsOn }: HabitResult) =>
  period === 'month' ? format(toDate(startsOn), 'MMM') : formatShort(startsOn);

function ResultsChart({ habit }: { habit: Habit }) {
  const query = useQuery(habitResultsQuery(habit.id));
  const results = useLoadedToday(query).data;
  const first = results?.[0];
  const last = results?.at(-1);
  if (!results || !first || !last) {
    return query.error ? (
      <PartError name="the chart" error={query.error} />
    ) : (
      <Skeleton className="h-64" />
    );
  }
  const { targetAmount, unit } = habit;
  // The tallest leaves a little space above it.
  const top =
    Math.max(targetAmount, ...results.map(({ amount }) => amount)) * 1.1;
  return (
    <ColumnChart
      title={
        results.length === 1
          ? 'So far'
          : `The last ${countLabel(results.length, last.period)}`
      }
      columns={results.map((result) => ({
        key: result.startsOn,
        height: result.amount / top,
        isStrong: result.amount >= result.target,
        ...describeResult(result, habit),
      }))}
      target={{
        height: targetAmount / top,
        label: formatAmount(targetAmount, unit),
      }}
      first={results.length > 1 ? shortLabel(first) : ''}
      last={last.period === 'day' ? 'Today' : `This ${last.period}`}
    />
  );
}

/** A month of days to fill in. */
function Month({ habit, canRecord }: { habit: Habit; canRecord: boolean }) {
  const [monthsAgo, setMonthsAgo] = useState(0);
  const dates = monthOf(habit.progress.date, monthsAgo);
  const [from = habit.progress.date] = dates;
  const query = useQuery(
    daysOfHabitQuery(habit.id, { from, to: dates.at(-1) ?? from }),
  );
  const days = useLoadedToday(query);
  const { data } = days;
  return (
    <View role="region" aria-label="Days">
      <View className="flex-row items-center justify-between">
        <PeriodButton
          to="previous"
          period="month"
          disabled={habit.startedOn >= from}
          onPress={() => setMonthsAgo(monthsAgo + 1)}
        />
        <Text
          role="heading"
          accessibilityLiveRegion="polite"
          className="font-medium"
        >
          {formatMonth(from)}
        </Text>
        <PeriodButton
          to="next"
          period="month"
          disabled={monthsAgo === 0}
          onPress={() => setMonthsAgo(monthsAgo - 1)}
        />
      </View>
      {/* Six weeks high, so that nothing moves when the month changes. */}
      <View className="min-h-79">
        {query.error && !data ? (
          <PartError name="the days" error={query.error} />
        ) : (
          <>
            <View
              className="flex-row"
              importantForAccessibility="no-hide-descendants"
            >
              {weekOf(from).map((date) => (
                <Text
                  key={date}
                  className="h-7 flex-1 text-center text-xs text-muted-foreground"
                >
                  {format(toDate(date), 'EEEEE')}
                </Text>
              ))}
            </View>
            {data &&
              inWeeks(data.days).map((week, index) => (
                <View key={index} className="flex-row">
                  {week.map((day, weekday) =>
                    day ? (
                      <HabitDayButton
                        key={day.date}
                        habit={habit}
                        day={day}
                        results={data.results}
                        label={format(toDate(day.date), 'd')}
                        canRecord={canRecord && days.canRecord}
                      />
                    ) : (
                      <View key={weekday} className="flex-1" />
                    ),
                  )}
                </View>
              ))}
          </>
        )}
      </View>
    </View>
  );
}

/** Rows from Monday to Sunday, with gaps before and after the month. */
function inWeeks(days: HabitDay[]): (HabitDay | undefined)[][] {
  const [first] = days;
  if (!first) return [];
  const gap = getISODay(toDate(first.date)) - 1;
  return Array.from({ length: Math.ceil((gap + days.length) / 7) }, (_, row) =>
    Array.from({ length: 7 }, (__, weekday) => days[row * 7 + weekday - gap]),
  );
}

/** The rest of the screen can still be used. */
const PartError = ({ name, error }: { name: string; error: Error }) => (
  <Text role="alert" className="text-sm text-destructive">
    {`Could not load ${name}. ${errorMessage(error)}`}
  </Text>
);
