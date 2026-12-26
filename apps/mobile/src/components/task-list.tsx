import type { ListTasks } from '@personal-assistant/api-client';
import { nameOf } from '@personal-assistant/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ItemList } from '@/components/item-list';
import { TaskRow } from '@/components/task-row';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectsQuery, tasksQuery } from '@/lib/api';

export function TaskList({
  query,
  empty,
}: {
  /** Which tasks to list, and in what order. */
  query: ListTasks;
  empty: string;
}) {
  const today = useToday();
  const tasks = useQuery({
    ...tasksQuery(query),
    // Keeps the list in place while a new filter or order loads.
    placeholderData: keepPreviousData,
  });
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  return (
    <ItemList
      item="task"
      items={tasks.data}
      queries={[tasks, projects, areas]}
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
