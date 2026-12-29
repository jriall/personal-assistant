import type { ListTasks } from '@personal-assistant/api-client';
import { ItemList } from '@/components/item-list';
import { TaskRow } from '@/components/task-row';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { useToday } from '@/hooks/use-today';
import { taskPages, tasksQuery } from '@/lib/api';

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
  return (
    <ItemList item="task" list={tasks} empty={empty}>
      {(task) => (
        <TaskRow
          task={task}
          view={query.view}
          // Its place is left out to keep the rows short.
          today={today}
        />
      )}
    </ItemList>
  );
}
