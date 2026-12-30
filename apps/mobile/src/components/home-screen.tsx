import {
  divideDue,
  formatToday,
  greeting,
  summariseDay,
} from '@personal-assistant/shared';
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
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useNewIds } from '@/hooks/use-new-ids';
import { useToday } from '@/hooks/use-today';
import { currentUserQuery, notificationsQuery, tasksQuery } from '@/lib/api';
import { slide } from '@/lib/motion';
import { colors } from '@/lib/theme';

/** Where the app opens: what needs attention today. */
export function HomeScreen() {
  const router = useRouter();
  const today = useToday();
  const user = useQuery(currentUserQuery);
  // All of them, because they are divided here and are never many. This is also
  // the copy to show without a connection.
  const dueSoon = useQuery(tasksQuery({ view: 'due_soon' }));
  const notifications = useQuery(notificationsQuery);
  // Only for a refresh that the user asked for.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const due = dueSoon.data && divideDue(dueSoon.data, today).due;
  const newIds = useNewIds(due, 'due');

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all(
      [user, dueSoon, notifications].map((query) => query.refetch()),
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
            <Text className="text-lg">{summariseDay(due, 0, today)}</Text>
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
