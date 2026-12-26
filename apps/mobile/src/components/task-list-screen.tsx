import type { TaskView } from '@personal-assistant/api-client';
import { findView, views } from '@personal-assistant/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { TaskList } from '@/components/task-list';
import { ViewTabs } from '@/components/view-tabs';

export function TaskListScreen() {
  // The web app's Tasks link opens Next too.
  const [current, setCurrent] = useState<TaskView>('next');
  const { view, empty } = findView(current);
  return (
    <View className="flex-1 bg-background">
      <ViewTabs tabs={views} current={view} onChange={setCurrent} />
      <TaskList key={view} view={view} empty={empty} />
    </View>
  );
}
