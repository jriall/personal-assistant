import type {
  Area,
  Project,
  TaskAction,
  TaskStatus,
} from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  NO_MATCHES,
  statusColors,
  statusLabels,
  toOptions,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { MultiFilterSelect } from '@/components/filter-select';
import { filterRow } from '@/components/list-page';
import { TaskTable } from '@/components/task-table';
import { useFilter } from '@/hooks/use-filter';
import { listTasks } from '@/lib/api';
import { cn } from '@/lib/utils';

const statuses = toOptions(statusLabels, statusColors);
const actions = toOptions(actionLabels, actionColors);

const unfinished: TaskStatus[] = ['not_started', 'in_progress'];
const everyAction: TaskAction[] = [];

/** The tasks in a project or area. Finished ones are hidden until chosen. */
export function FilteredTaskTable({
  item,
  place,
  projects,
  areas,
}: {
  item: 'project' | 'area';
  /** The project or area that the tasks are in. */
  place: { projectId: string } | { areaId: string };
  projects: Project[];
  areas: Area[];
}) {
  // The names say task because an area's page has other lists too.
  const status = useFilter('taskStatus', statuses, unfinished);
  const action = useFilter('taskAction', actions, everyAction);

  // Finished tasks may be all that there is, so the filters are needed unless
  // there are none. They stay if that cannot be found out.
  const total = useQuery({
    queryKey: ['tasks', 'total', place],
    queryFn: async () =>
      (await listTasks({ view: 'active', ...place, limit: 1, offset: 0 }))
        .total,
  });
  const hasNone = total.data === 0;

  const showsEveryAction = isEverything(action.values, actions);
  let empty = NO_MATCHES;
  if (hasNone || (showsEveryAction && isEverything(status.values, statuses))) {
    empty = `No tasks in this ${item}.`;
  } else if (showsEveryAction && status.isDefault) {
    empty = `No unfinished tasks in this ${item}.`;
  }

  return (
    <>
      {!hasNone && (
        <div
          className={cn(
            filterRow,
            'pb-2',
            // Only holds their space until it is known if they are needed.
            total.isLoading && 'invisible',
          )}
        >
          <MultiFilterSelect
            name="status"
            all="All statuses"
            options={statuses}
            values={status.values}
            onChange={status.change}
          />
          <MultiFilterSelect
            name="action"
            all="All actions"
            options={actions}
            values={action.values}
            onChange={action.change}
          />
        </div>
      )}
      <TaskTable
        query={{
          view: 'active',
          ...place,
          status: status.values,
          action: action.values,
        }}
        projects={projects}
        areas={areas}
        within={item}
        empty={empty}
      />
    </>
  );
}

/** Choosing nothing shows everything, as does choosing every option. */
const isEverything = (values: string[], options: unknown[]) =>
  values.length === 0 || values.length === options.length;
