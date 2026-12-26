import { actionForNewTask, findView, views } from '@personal-assistant/shared';
import type { TaskView } from '@personal-assistant/api-client';
import {
  ArchiveIcon,
  CircleCheckIcon,
  PlusIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { TaskList } from '@/components/task-list';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const icons: Partial<Record<TaskView, LucideIcon>> = {
  completed: CircleCheckIcon,
  archived: ArchiveIcon,
};

export function TaskListScreen() {
  // The web app's Tasks link opens Next too.
  const [current, setCurrent] = useState<TaskView>('next');
  const router = useRouter();
  const { view, empty } = findView(current);
  return (
    <View className="flex-1 bg-background">
      <ScrollView
        horizontal
        role="tablist"
        showsHorizontalScrollIndicator={false}
        className="grow-0 border-b border-border"
        contentContainerClassName="px-2"
      >
        {views.map((tab) => {
          const isCurrent = tab.view === view;
          const Icon = icons[tab.view];
          return (
            <Pressable
              key={tab.view}
              role="tab"
              aria-selected={isCurrent}
              className={cn(
                'h-12 flex-row items-center gap-1.5 border-b-2 border-transparent px-3',
                isCurrent && 'border-foreground',
              )}
              onPress={() => setCurrent(tab.view)}
            >
              {Icon && (
                <Icon
                  size={16}
                  color={isCurrent ? colors.foreground : colors.mutedForeground}
                />
              )}
              <Text className={cn(!isCurrent && 'text-muted-foreground')}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <TaskList key={view} view={view} empty={empty} />
      <Pressable
        role="button"
        accessibilityLabel="New task"
        className="absolute right-4 bottom-4 size-14 items-center justify-center rounded-full bg-primary shadow-lg active:bg-primary/90"
        onPress={() =>
          router.navigate({
            pathname: '/tasks/new',
            params: { action: actionForNewTask(view) },
          })
        }
      >
        <PlusIcon size={28} color={colors.foreground} />
      </Pressable>
    </View>
  );
}
