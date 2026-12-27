import type { TaskSort, TaskView } from '@personal-assistant/api-client';
import {
  actionForNewTask,
  findView,
  NO_MATCHES,
  taskSorts,
  views,
  type Sort,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AddButton } from '@/components/add-button';
import {
  PlaceFilterControl,
  ListControls,
  SortControl,
} from '@/components/list-controls';
import { ListHeader } from '@/components/list-header';
import { TaskList } from '@/components/task-list';
import { ViewTabs } from '@/components/view-tabs';
import { areasQuery, projectsQuery } from '@/lib/api';

export function TaskListScreen() {
  // The web app's Tasks link opens Next too.
  const [current, setCurrent] = useState<TaskView>('next');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort<TaskSort>>({});
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const router = useRouter();
  const { view, empty } = findView(current);
  const isFiltered = projectId !== null || areaId !== null;
  return (
    <View className="flex-1 bg-background">
      <ListHeader>
        <ViewTabs
          tabs={views}
          current={view}
          onChange={(next) => {
            setCurrent(next);
            // Each view opens in its own order, but keeps the filters.
            setSort({});
          }}
        />
        <ListControls>
          <PlaceFilterControl
            name="project"
            items={projects.data}
            value={projectId}
            onChange={setProjectId}
          />
          <PlaceFilterControl
            name="area"
            items={areas.data}
            value={areaId}
            onChange={setAreaId}
          />
          <SortControl choices={taskSorts} sort={sort} onChange={setSort} />
        </ListControls>
      </ListHeader>
      <TaskList
        key={view}
        query={{
          view,
          projectId: projectId ?? undefined,
          areaId: areaId ?? undefined,
          ...sort,
        }}
        empty={isFiltered ? NO_MATCHES : empty}
      />
      <AddButton
        label="New task"
        onPress={() =>
          router.navigate({
            pathname: '/tasks/new',
            params: {
              action: actionForNewTask(view),
              ...(projectId && { projectId }),
              ...(areaId && { areaId }),
            },
          })
        }
      />
    </View>
  );
}
