import {
  countDailyLeft,
  divideDue,
  errorMessage,
  formatToday,
  fromDate,
  greeting,
  listBirthdaysToday,
  listComingUp,
  listEventsComingUp,
  summariseDay,
} from '@personal-assistant/shared';
import type { Habit } from '@personal-assistant/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AddButton } from '@/components/add-button';
import { CalendarError, CalendarToday } from '@/components/calendar-today';
import { ComingUp } from '@/components/coming-up';
import { HomeBirthday } from '@/components/home-birthday';
import { HomeHabits, HomeHabitsLoading } from '@/components/home-habits';
import { HomeSection } from '@/components/home-section';
import { Lagging, LaggingEdge, LaggingScrollView } from '@/components/lagging';
import { ListRow } from '@/components/list-row';
import { LoadError } from '@/components/load-error';
import { MorningBriefing } from '@/components/morning-briefing';
import { NotificationStack } from '@/components/notification-stack';
import { RefreshError } from '@/components/refresh-error';
import { Ship } from '@/components/ship';
import { TaskRow } from '@/components/task-row';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { WaitingTaskRows } from '@/components/waiting-task-rows';
import { Weather } from '@/components/weather';
import { useEventsToday } from '@/hooks/use-events-today';
import { useLoadedToday } from '@/hooks/use-loaded-today';
import { useNewIds } from '@/hooks/use-new-ids';
import { useToday } from '@/hooks/use-today';
import { useWaitingTasks } from '@/hooks/use-waiting-tasks';
import {
  birthdaysQuery,
  calendarQuery,
  currentUserQuery,
  habitsQuery,
  morningBriefingQuery,
  notificationsQuery,
  tasksQuery,
} from '@/lib/api';
import { matchesView } from '@/lib/filters';
import { slide } from '@/lib/motion';
import { colors } from '@/lib/theme';
import { sendWaitingTasks } from '@/lib/waiting-tasks';

const isRunning = ({ archivedAt, pausedOn }: Habit) =>
  archivedAt === null && pausedOn === null;

/** Where the app opens: what needs attention today. */
export function HomeScreen() {
  const router = useRouter();
  const today = useToday();
  const queryClient = useQueryClient();
  const user = useQuery(currentUserQuery);
  // All of them, because they are divided here and are never many. This is also
  // the copy to show without a connection.
  const dueSoon = useQuery(tasksQuery({ view: 'due_soon' }));
  const doneToday = useQuery(tasksQuery({ view: 'done_today' }));
  // The copies that are loaded ahead have everything.
  const birthdays = useQuery(birthdaysQuery);
  const notifications = useQuery(notificationsQuery);
  const habitsLoad = useQuery(habitsQuery);
  const habits = useLoadedToday(habitsLoad);
  const running = habits.data?.filter(isRunning);
  // Not saved on the phone, so there may be nothing to show.
  const calendar = useQuery(calendarQuery);
  const events = useEventsToday(calendar.data);
  // Not saved either. The date is so that yesterday's is never shown.
  const briefing = useQuery(morningBriefingQuery(today));
  // Says nothing if the API could not be reached, because the tasks do, and
  // there may be no calendar.
  const isCalendarUnavailable = calendar.data?.status === 'unavailable';
  // Only for a refresh that the user asked for.
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Her video stops once she has been scrolled past.
  const shipBottom = useRef(Infinity);
  const [isShipInView, setIsShipInView] = useState(true);
  const divided = dueSoon.data && divideDue(dueSoon.data, today);
  const due = divided?.due;
  // New tasks that the API does not have yet.
  const waiting = useWaitingTasks({ view: 'due_soon' }, dueSoon.data);
  const isDue = ({ task }: (typeof waiting)[number]) =>
    matchesView(task, 'due_soon', today) &&
    task.dueDate !== null &&
    task.dueDate <= today;
  // These may not be due, but are here to be noticed.
  const refused = waiting.filter(({ refusal }) => refusal !== undefined);
  const waitingDue = waiting.filter(
    (entry) => entry.refusal === undefined && isDue(entry),
  );
  const allDue = due && [
    ...waiting.filter(isDue).map(({ task }) => task),
    ...due,
  ];
  // A copy from another day says what was done then.
  const done =
    fromDate(new Date(doneToday.dataUpdatedAt)) === today
      ? (doneToday.data ?? [])
      : [];
  const newIds = useNewIds(due, 'due');
  const activeBirthdays = (birthdays.data ?? []).filter(
    ({ archivedAt }) => archivedAt === null,
  );
  const birthdaysToday = listBirthdaysToday(activeBirthdays, today);
  // These take the place of the tasks to do once none are left.
  const shownDone = allDue?.length === 0 ? done : [];
  const hasRows =
    birthdaysToday.length +
      events.length +
      waitingDue.length +
      (due?.length ?? 0) +
      shownDone.length >
      0 || isCalendarUnavailable;
  const loadingHabits = (habitsLoad.data ?? []).filter(isRunning).length;
  const hasHabits =
    due !== undefined &&
    (running ? running.length > 0 : !!habitsLoad.error || loadingHabits > 0);

  async function refresh() {
    setIsRefreshing(true);
    // Not waited for, because Google can be slow.
    void calendar.refetch();
    // Nor for this, because Claude may be writing it.
    void briefing.refetch();
    await Promise.all([
      ...[user, dueSoon, doneToday, birthdays, notifications, habitsLoad].map(
        (query) => query.refetch(),
      ),
      sendWaitingTasks(queryClient),
    ]);
    setIsRefreshing(false);
  }

  return (
    <View className="flex-1 bg-background">
      <LaggingScrollView
        testID="home"
        onScroll={({ nativeEvent }) =>
          setIsShipInView(nativeEvent.contentOffset.y < shipBottom.current)
        }
        // Leaves room to scroll the last row clear of the + button.
        contentContainerClassName="grow pb-24"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            colors={[colors.ring]}
            progressBackgroundColor={colors.accent}
            onRefresh={() => void refresh()}
          />
        }
      >
        {/* Her edges are the colour of the page, so the top goes into the space
            above her. */}
        <View
          testID="ship-space"
          className="-mt-2 w-4/5 max-w-md self-center overflow-hidden"
          onLayout={({ nativeEvent: { layout } }) => {
            shipBottom.current = layout.y + layout.height;
          }}
        >
          <Lagging>
            <Ship isInView={isShipInView} />
          </Lagging>
          <LaggingEdge />
        </View>
        <View className="gap-1 px-4 pt-1 pb-2">
          <Text className="text-sm text-muted-foreground">
            {formatToday(today)}
          </Text>
          <Text role="heading" className="text-3xl font-semibold">
            {greeting(user.data?.name)}
          </Text>
          {allDue && (
            <Text className="text-lg">
              {summariseDay(
                allDue,
                done.length,
                today,
                running ? countDailyLeft(running) : null,
              )}
            </Text>
          )}
          <MorningBriefing
            text={briefing.data}
            isLoading={briefing.isLoading}
          />
          {/* Moves up when there is no briefing, as the sections below do. */}
          <Animated.View layout={slide}>
            <Weather />
          </Animated.View>
        </View>
        <NotificationStack />
        {refused.length > 0 && (
          <HomeSection title="Not uploaded">
            <WaitingTaskRows tasks={refused} />
          </HomeSection>
        )}
        {due && dueSoon.error && (
          <RefreshError
            name="your tasks"
            queries={[dueSoon]}
            className="px-4 py-3"
          />
        )}
        {(hasRows || hasHabits) && (
          <HomeSection
            title="Today"
            nested={
              !due ? null : running ? (
                <HomeHabits habits={running} canRecord={habits.canRecord} />
              ) : habitsLoad.error ? (
                <Text
                  role="alert"
                  className="px-4 py-3 text-sm text-destructive"
                >
                  {`Could not load your habits. ${errorMessage(habitsLoad.error)}`}
                </Text>
              ) : (
                <HomeHabitsLoading count={loadingHabits} />
              )
            }
          >
            {hasRows && (
              <>
                {birthdaysToday.map((birthday) => (
                  <View key={birthday.id} className="border-b border-border">
                    <HomeBirthday birthday={birthday} />
                  </View>
                ))}
                {isCalendarUnavailable ? (
                  <CalendarError
                    isRetrying={calendar.isFetching}
                    onRetry={() => void calendar.refetch()}
                  />
                ) : (
                  <CalendarToday events={events} />
                )}
                <WaitingTaskRows tasks={waitingDue} />
                {due?.map((task) => (
                  <ListRow
                    key={task.id}
                    isNew={newIds.includes(task.id)}
                    canSlide
                  >
                    <TaskRow task={task} today={today} isBrief />
                  </ListRow>
                ))}
                {shownDone.map((task) => (
                  <ListRow key={task.id} isNew={false} canSlide>
                    <TaskRow task={task} today={today} isBrief />
                  </ListRow>
                ))}
              </>
            )}
          </HomeSection>
        )}
        {due ? (
          <ComingUp
            days={listComingUp(
              divided.upcoming,
              activeBirthdays,
              today,
              listEventsComingUp(calendar.data?.events ?? [], today),
            )}
          />
        ) : dueSoon.error ? (
          <LoadError
            title="Could not load your tasks"
            error={dueSoon.error}
            isRetrying={dueSoon.isFetching}
            onRetry={() => void refresh()}
          />
        ) : (
          <View
            accessible
            accessibilityLabel="Loading your tasks"
            className="gap-3 p-4"
          >
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </View>
        )}
      </LaggingScrollView>
      <AddButton
        label="New task"
        onPress={() =>
          router.navigate({
            pathname: '/tasks/new',
            params: { action: 'inbox' },
          })
        }
      />
    </View>
  );
}
