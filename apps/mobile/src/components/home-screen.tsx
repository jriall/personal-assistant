import {
  divideDue,
  formatToday,
  fromDate,
  greeting,
  listComingUp,
  summariseDay,
  type ComingUpDay,
} from '@personal-assistant/shared';
import type { Book } from '@personal-assistant/api-client';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AddButton } from '@/components/add-button';
import { ListRow } from '@/components/list-row';
import { LoadError } from '@/components/load-error';
import { NotificationStack } from '@/components/notification-stack';
import { RefreshError } from '@/components/refresh-error';
import { TaskRow } from '@/components/task-row';
import { RowPressable } from '@/components/ui/row-pressable';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useNewIds } from '@/hooks/use-new-ids';
import { useToday } from '@/hooks/use-today';
import {
  birthdaysQuery,
  booksQuery,
  currentUserQuery,
  notificationsQuery,
  tasksQuery,
} from '@/lib/api';
import { slide } from '@/lib/motion';
import { colors } from '@/lib/theme';

/** Many can be marked as being read, so only the latest started are shown. */
const BOOKS_SHOWN = 3;

/** Where the app opens: what needs attention today. */
export function HomeScreen() {
  const router = useRouter();
  const today = useToday();
  const user = useQuery(currentUserQuery);
  // All of them, because they are divided here and are never many. This is also
  // the copy to show without a connection.
  const dueSoon = useQuery(tasksQuery({ view: 'due_soon' }));
  const doneToday = useQuery(tasksQuery({ view: 'done_today' }));
  // The copies that are loaded ahead have everything.
  const birthdays = useQuery(birthdaysQuery);
  const reading = useQuery(booksQuery({ view: 'reading' }));
  const notifications = useQuery(notificationsQuery);
  // Only for a refresh that the user asked for.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const divided = dueSoon.data && divideDue(dueSoon.data, today);
  const due = divided?.due;
  // A copy from another day says what was done then.
  const done =
    fromDate(new Date(doneToday.dataUpdatedAt)) === today
      ? (doneToday.data ?? [])
      : [];
  const newIds = useNewIds(due, 'due');

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all(
      [user, dueSoon, doneToday, birthdays, reading, notifications].map(
        (query) => query.refetch(),
      ),
    );
    setIsRefreshing(false);
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        testID="home"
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
        <View className="gap-1 px-4 pt-4 pb-2">
          <Text className="text-sm text-muted-foreground">
            {formatToday(today)}
          </Text>
          <Text role="heading" className="text-3xl font-semibold">
            {greeting(user.data?.name)}
          </Text>
          {due && (
            <Text className="text-lg">
              {summariseDay(due, done.length, today)}
            </Text>
          )}
        </View>
        <NotificationStack />
        {due ? (
          <>
            {dueSoon.error && (
              <RefreshError
                name="your tasks"
                queries={[dueSoon]}
                className="px-4 py-3"
              />
            )}
            {due.length > 0 && (
              <HomeSection title="To do today">
                {due.map((task) => (
                  <ListRow
                    key={task.id}
                    isNew={newIds.includes(task.id)}
                    canSlide
                  >
                    <TaskRow task={task} today={today} isBrief />
                  </ListRow>
                ))}
              </HomeSection>
            )}
            {due.length === 0 && done.length > 0 && (
              <HomeSection title="Done today">
                {done.map((task) => (
                  <ListRow key={task.id} isNew={false} canSlide>
                    <TaskRow task={task} today={today} isBrief />
                  </ListRow>
                ))}
              </HomeSection>
            )}
            <ComingUp
              days={listComingUp(
                divided.upcoming,
                (birthdays.data ?? []).filter(
                  ({ archivedAt }) => archivedAt === null,
                ),
                today,
              )}
            />
            <Reading books={(reading.data ?? []).slice(0, BOOKS_SHOWN)} />
          </>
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
      </ScrollView>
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

function ComingUp({ days }: { days: ComingUpDay[] }) {
  const router = useRouter();
  if (days.length === 0) return null;
  return (
    <HomeSection title="Coming up">
      {days.map(({ date, label, birthdays, tasks }) => (
        <View key={date} className="flex-row border-b border-border pl-4">
          <Text className="w-24 py-3 text-sm/6 text-muted-foreground">
            {label}
          </Text>
          <View className="flex-1">
            {/* These do not open, because their screens are only for changing
                them. */}
            {birthdays.map(({ id, text }) => (
              <Text key={id} className="py-3 pr-4" accessibilityLabel={text}>
                {`🎂 ${text}`}
              </Text>
            ))}
            {tasks.map(({ id, title }) => (
              <RowPressable
                key={id}
                accessibilityLabel={title}
                className="min-h-12 justify-center py-3 pr-4"
                onPress={() =>
                  router.navigate({ pathname: '/tasks/[id]', params: { id } })
                }
              >
                <Text>{title}</Text>
              </RowPressable>
            ))}
          </View>
        </View>
      ))}
    </HomeSection>
  );
}

function Reading({ books }: { books: Book[] }) {
  const router = useRouter();
  if (books.length === 0) return null;
  return (
    <HomeSection title="Reading">
      {books.map(({ id, title, author }) => (
        <RowPressable
          key={id}
          accessibilityLabel={author ? `${title}, by ${author}` : title}
          className="min-h-14 justify-center border-b border-border px-4 py-2"
          onPress={() =>
            router.navigate({ pathname: '/books/[id]', params: { id } })
          }
        >
          <Text>{title}</Text>
          {author && (
            <Text className="text-sm text-muted-foreground">{author}</Text>
          )}
        </RowPressable>
      ))}
    </HomeSection>
  );
}

/** Its rows reach the edges of the screen, as they do in the lists. */
const HomeSection = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  // Slides up when a section above it gets shorter.
  <Animated.View layout={slide}>
    <View role="region" aria-label={title} className="pt-3">
      <Text role="heading" className="px-4 pb-2 text-lg font-semibold">
        {title}
      </Text>
      <View className="border-t border-border">{children}</View>
    </View>
  </Animated.View>
);
