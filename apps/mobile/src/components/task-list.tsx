import type { TaskView } from '@personal-assistant/api-client';
import { errorMessage, nameOf } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { HmsSurprise } from '@/components/hms-surprise';
import { TaskRow } from '@/components/task-row';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectsQuery, tasksQuery } from '@/lib/api';
import { colors } from '@/lib/theme';

export function TaskList({ view, empty }: { view: TaskView; empty: string }) {
  const today = useToday();
  const tasks = useQuery(tasksQuery({ view }));
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  // Only for a refresh that the user asked for.
  const [isRefreshing, setIsRefreshing] = useState(false);

  const queries = [tasks, projects, areas];
  const error = queries.find((query) => query.error)?.error;
  const isLoaded = queries.every((query) => query.data);

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all(queries.map((query) => query.refetch()));
    setIsRefreshing(false);
  }

  return (
    <FlatList
      testID="task-list"
      data={isLoaded ? tasks.data : []}
      keyExtractor={(task) => task.id}
      renderItem={({ item }) => (
        <TaskRow
          task={item}
          project={nameOf(projects.data ?? [], item.projectId)}
          area={nameOf(areas.data ?? [], item.areaId)}
          today={today}
        />
      )}
      // Leaves room to scroll the last task clear of a toast.
      contentContainerClassName="grow pb-24"
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          colors={[colors.ring]}
          onRefresh={() => void refresh()}
        />
      }
      ListHeaderComponent={
        isLoaded && error ? (
          <Text role="alert" className="px-4 py-3 text-sm text-destructive">
            Could not refresh your tasks. {errorMessage(error)}
          </Text>
        ) : undefined
      }
      ListEmptyComponent={
        isLoaded ? (
          <View className="grow items-center justify-center gap-4 p-6">
            <HmsSurprise />
            <Text className="text-center text-lg text-muted-foreground">
              {empty}
            </Text>
          </View>
        ) : error ? (
          <View className="grow justify-center gap-6 p-6">
            <View role="alert" className="gap-1">
              <Text className="text-center text-lg font-medium text-destructive">
                Could not load your tasks
              </Text>
              <Text className="text-center text-muted-foreground">
                {errorMessage(error)}
              </Text>
            </View>
            <Button
              variant="outline"
              disabled={isRefreshing}
              onPress={() => void refresh()}
            >
              <Text>{isRefreshing ? 'Trying again…' : 'Try again'}</Text>
            </Button>
          </View>
        ) : (
          <View
            accessible
            accessibilityLabel="Loading tasks"
            className="gap-3 p-4"
          >
            <View className="h-16 rounded-md bg-muted" />
            <View className="h-16 rounded-md bg-muted" />
            <View className="h-16 rounded-md bg-muted" />
          </View>
        )
      }
      ListFooterComponent={
        isLoaded && tasks.data?.length ? (
          <Text className="px-4 py-3 text-sm text-muted-foreground">
            {tasks.data.length} {tasks.data.length === 1 ? 'task' : 'tasks'}
          </Text>
        ) : undefined
      }
    />
  );
}
