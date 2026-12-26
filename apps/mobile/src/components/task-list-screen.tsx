import type { TaskView } from '@personal-assistant/api-client';
import { actionForNewTask, findView, views } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { PlusIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { TaskList } from '@/components/task-list';
import { ViewTabs } from '@/components/view-tabs';
import { colors } from '@/lib/theme';

export function TaskListScreen() {
  // The web app's Tasks link opens Next too.
  const [current, setCurrent] = useState<TaskView>('next');
  const router = useRouter();
  const { view, empty } = findView(current);
  return (
    <View className="flex-1 bg-background">
      <ViewTabs tabs={views} current={view} onChange={setCurrent} />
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
