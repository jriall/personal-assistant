import type { ListTasks } from '@personal-assistant/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { ItemList } from '@/components/item-list';
import { TaskRow } from '@/components/task-row';
import { WaitingTaskRows } from '@/components/waiting-task-rows';
import { usePagedList, useSavedList } from '@/hooks/use-paged-list';
import { useToday } from '@/hooks/use-today';
import { useWaitingTasks } from '@/hooks/use-waiting-tasks';
import { taskPages, tasksQuery } from '@/lib/api';
import { sendWaitingTasks } from '@/lib/waiting-tasks';

export function TaskList({
  query,
  empty,
}: {
  /** Which tasks to list, and in what order. */
  query: ListTasks;
  empty: string;
}) {
  const today = useToday();
  const queryClient = useQueryClient();
  const tasks = usePagedList(taskPages(query), useSavedList(tasksQuery(query)));
  const waiting = useWaitingTasks(query, tasks.data?.items);
  return (
    <ItemList
      item="task"
      list={tasks}
      empty={empty}
      above={
        waiting.length > 0 ? <WaitingTaskRows tasks={waiting} /> : undefined
      }
      onRefresh={() => sendWaitingTasks(queryClient)}
    >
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
