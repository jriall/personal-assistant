import type { Project } from '@personal-assistant/api-client';
import { taskSorts } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { ItemSection } from '@/components/item-section';
import { FilterControl, SortControl } from '@/components/list-controls';
import { TaskRow } from '@/components/task-row';
import { WaitingTaskRows } from '@/components/waiting-task-rows';
import { UNFINISHED, type useActiveTasks } from '@/hooks/use-active-tasks';
import { useToday } from '@/hooks/use-today';
import { useWaitingTasks } from '@/hooks/use-waiting-tasks';

/** The tasks in a project or area. */
export function TaskSection({
  tasks,
  parent,
  canAdd,
  projects = [],
  place,
}: {
  tasks: ReturnType<typeof useActiveTasks>;
  /** Where a new task starts. */
  parent: { projectId: string } | { areaId: string };
  canAdd: boolean;
  /** To name the project of each task, unless they are all in the same one. */
  projects?: Project[];
  place: 'project' | 'area';
}) {
  const router = useRouter();
  const today = useToday();
  const { list, sort, setSort, showsFinished, setShowsFinished } = tasks;
  const waiting = useWaitingTasks(parent, list.data?.items).filter(
    ({ task }) => showsFinished || UNFINISHED.includes(task.status),
  );
  const isEvery = showsFinished || tasks.hasNone;
  return (
    <ItemSection
      item="task"
      list={list}
      empty={`No ${isEvery ? '' : 'unfinished '}tasks in this ${place}.`}
      above={
        waiting.length > 0 ? <WaitingTaskRows tasks={waiting} /> : undefined
      }
      note={
        list.isPartial && list.error
          ? 'Completed tasks are not shown, because they have not been loaded.'
          : undefined
      }
      filterControl={
        tasks.needsFilter && (
          <FilterControl
            name="status"
            options={[
              { value: null, label: 'Unfinished' },
              { value: 'all', label: 'All tasks' },
            ]}
            value={showsFinished ? 'all' : null}
            onChange={(value) => setShowsFinished(value === 'all')}
          />
        )
      }
      sortControl={
        <SortControl choices={taskSorts} sort={sort} onChange={setSort} />
      }
      onAdd={
        canAdd
          ? () =>
              router.navigate({
                pathname: '/tasks/new',
                params: { action: 'inbox', ...parent },
              })
          : undefined
      }
    >
      {(task) => <TaskRow task={task} projects={projects} today={today} />}
    </ItemSection>
  );
}
