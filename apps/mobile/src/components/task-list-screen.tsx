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
import { RecurringTaskList } from '@/components/recurring-task-list';
import { TaskList } from '@/components/task-list';
import { ViewContent } from '@/components/view-content';
import { ViewTabs } from '@/components/view-tabs';
import { useSavedList } from '@/hooks/use-paged-list';
import { areasQuery, projectsQuery, tasksQuery } from '@/lib/api';
import { matchesPlace } from '@/lib/filters';

const RECURRING = 'recurring';
type Tab = TaskView | typeof RECURRING;

// Not one of the shared views, because the API lists these separately.
const firstFinished = views.findIndex(({ view }) => view === 'completed');
const tabs: { view: Tab; label: string }[] = [
  ...views.slice(0, firstFinished),
  { view: RECURRING, label: 'Recurring' },
  ...views.slice(firstFinished),
];

export function TaskListScreen() {
  // The web app's Tasks link opens Next too.
  const [current, setCurrent] = useState<Tab>('next');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort<TaskSort>>({});
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const router = useRouter();
  const { view, empty } = findView(current);
  // Completed and archived tasks are not saved, so they have no counts.
  const saved = useSavedList(tasksQuery({ view }));
  const count = (changes: {
    projectId?: string | null;
    areaId?: string | null;
  }) =>
    saved?.items.filter((item) =>
      matchesPlace(item, { projectId, areaId, ...changes }),
    ).length;
  const isRecurring = current === RECURRING;
  const isFiltered = projectId !== null || areaId !== null;
  return (
    <View className="flex-1 bg-background">
      <ListHeader>
        <ViewTabs
          tabs={tabs}
          current={current}
          onChange={(next) => {
            setCurrent(next);
            // Each view opens in its own order, but keeps the filters.
            setSort({});
          }}
        />
        {!isRecurring && (
          <ListControls>
            <PlaceFilterControl
              name="project"
              items={projects.data}
              count={(id) => count({ projectId: id })}
              value={projectId}
              onChange={setProjectId}
            />
            <PlaceFilterControl
              name="area"
              items={areas.data}
              count={(id) => count({ areaId: id })}
              value={areaId}
              onChange={setAreaId}
            />
            <SortControl choices={taskSorts} sort={sort} onChange={setSort} />
          </ListControls>
        )}
      </ListHeader>
      <ViewContent tabs={tabs} current={current}>
        {isRecurring ? (
          <RecurringTaskList />
        ) : (
          <TaskList
            query={{
              view,
              projectId: projectId ?? undefined,
              areaId: areaId ?? undefined,
              ...sort,
            }}
            empty={isFiltered ? NO_MATCHES : empty}
          />
        )}
      </ViewContent>
      <AddButton
        label="New task"
        onPress={() =>
          router.navigate({
            pathname: '/tasks/new',
            params: isRecurring
              ? { repeats: 'true' }
              : {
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
