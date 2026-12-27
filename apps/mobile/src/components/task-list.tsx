import type { ListTasks } from '@personal-assistant/api-client';
import { nameOf } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { ItemList } from '@/components/item-list';
import { TaskRow } from '@/components/task-row';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectsQuery, taskPages, tasksQuery } from '@/lib/api';

export function TaskList({
  query,
  empty,
}: {
  /** Which tasks to list, and in what order. */
  query: ListTasks;
  empty: string;
}) {
  const today = useToday();
  const tasks = usePagedList(taskPages(query), useSavedList(tasksQuery(query)));
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  return (
    <ItemList
      item="task"
      list={tasks}
      queries={[projects, areas]}
      empty={empty}
    >
      {(task) => (
        <TaskRow
          task={task}
          project={nameOf(projects.data ?? [], task.projectId)}
          area={nameOf(areas.data ?? [], task.areaId)}
          today={today}
        />
      )}
    </ItemList>
  );
}
