import type { Project } from '@personal-assistant/api-client';
import { nameOf, taskSorts } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { ItemSection } from '@/components/item-section';
import { SortControl } from '@/components/list-controls';
import { TaskRow } from '@/components/task-row';
import type { useActiveTasks } from '@/hooks/use-active-tasks';
import { useToday } from '@/hooks/use-today';

/** The tasks in a project or area. */
export function TaskSection({
  tasks,
  parent,
  canAdd,
  projects = [],
  empty,
}: {
  tasks: ReturnType<typeof useActiveTasks>;
  /** Where a new task starts. */
  parent: { projectId: string } | { areaId: string };
  canAdd: boolean;
  /** To name the project of each task, unless they are all in the same one. */
  projects?: Project[];
  empty: string;
}) {
  const router = useRouter();
  const today = useToday();
  const { items, isPartial, error, isFetching, sort, setSort } = tasks;
  return (
    <ItemSection
      item="task"
      // Finding none among the saved ones means little until loading fails.
      items={isPartial && !error && items?.length === 0 ? undefined : items}
      query={{ error, isFetching, refetch: tasks.refetch }}
      empty={empty}
      note={
        isPartial && error
          ? 'Completed tasks are not shown, because they have not been loaded.'
          : undefined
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
      {(task) => (
        <TaskRow
          task={task}
          project={nameOf(projects, task.projectId)}
          // It is the one on screen, or that of the project on screen.
          area={null}
          today={today}
        />
      )}
    </ItemSection>
  );
}
