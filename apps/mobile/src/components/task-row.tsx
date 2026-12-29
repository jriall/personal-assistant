import type { Project, Task, TaskView } from '@personal-assistant/api-client';
import {
  actionLabels,
  available,
  nameOf,
  priorityLabels,
  statusLabels,
  taskDue,
} from '@personal-assistant/shared';
import {
  CircleCheckIcon,
  CircleIcon,
  CircleXIcon,
  FolderIcon,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { DueDate } from '@/components/due-date';
import { Place } from '@/components/place';
import { DateProperty, OptionProperty } from '@/components/row-property';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import {
  actionOptions,
  priorityOptions,
  statusOptions,
  type TaskFieldValues,
  useAskForDueDate,
} from '@/components/task-fields';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { updateWithUndo } from '@/lib/task-changes';
import { colors } from '@/lib/theme';

/** A task, which opens when tapped anywhere but on a property. */
export function TaskRow({
  task: saved,
  view,
  projects = [],
  today,
}: {
  task: Task;
  /** The list it is in, whose own action needs no colour. */
  view?: TaskView;
  /** To show its project. Leave out where it is not needed. */
  projects?: Project[];
  today: string;
}) {
  const router = useRouter();
  // What was chosen is shown while it is being saved.
  const { pending, change: save } = useFieldChanges<TaskFieldValues>(
    (changes, property, earlier) =>
      updateWithUndo({ ...saved, ...earlier }, changes, property),
  );
  const task = { ...saved, ...pending };
  const { change, dueDateSheet } = useAskForDueDate(task, save);

  // The API works this out from the status.
  const isDone = pending.status
    ? ['done', 'not_doing'].includes(pending.status)
    : task.completedAt !== null;
  const project = nameOf(projects, task.projectId);
  const due = taskDue(task, today);
  // Undefined for a value added to the API after this app was built.
  const action: string | undefined = actionLabels[task.action];
  const status: string | undefined = statusLabels[task.status];
  const priority: string | undefined =
    task.priority === null ? undefined : priorityLabels[task.priority];

  const Circle = !isDone
    ? CircleIcon
    : task.status === 'not_doing'
      ? CircleXIcon
      : CircleCheckIcon;

  return (
    <View className="flex-row border-b border-border bg-background pr-4">
      <Pressable
        role="checkbox"
        aria-checked={isDone}
        accessibilityLabel={`Done: ${task.title}`}
        disabled={pending.status !== undefined}
        className="min-h-12 w-14 items-center pt-2"
        onPress={() =>
          change({ status: isDone ? 'not_started' : 'done' }, 'status')
        }
      >
        <Circle
          size={24}
          color={isDone ? colors.green : colors.mutedForeground}
        />
      </Pressable>
      <Pressable
        role="button"
        accessibilityLabel={[
          task.title,
          action,
          status,
          priority && `${priority} priority`,
          due && `due ${due.spokenLabel}`,
          project && `project ${project}`,
          task.recurrence && 'repeats',
          descriptionLabel(task.description),
        ]
          .filter(Boolean)
          .join(', ')}
        onPress={() =>
          router.navigate({
            pathname: '/tasks/[id]',
            params: { id: task.id },
          })
        }
        className="flex-1 pt-2"
      >
        <RowTitle
          title={task.title}
          description={task.description}
          isRecurring={task.recurrence !== null}
        />
        <View className="min-h-10 flex-row flex-wrap items-center gap-x-3">
          {/* What decides which task to do comes first. */}
          <DateProperty
            label="Due date"
            itemName={task.title}
            value={task.dueDate}
            onChange={(dueDate) => change({ dueDate }, 'due date')}
          >
            {due && <DueDate due={due} />}
          </DateProperty>
          <OptionProperty
            label="Priority"
            itemName={task.title}
            value={task.priority}
            options={priorityOptions}
            onChange={(priority) => change({ priority }, 'priority')}
          />
          <OptionProperty
            label="Action"
            itemName={task.title}
            value={task.action}
            options={actionOptions}
            quiet={view}
            onChange={(action) => change({ action }, 'action')}
          />
          <OptionProperty
            label="Status"
            itemName={task.title}
            value={task.status}
            options={statusOptions}
            quiet="not_started"
            onChange={(status) => change({ status }, 'status')}
          />
          {project && (
            <OptionProperty
              label="Project"
              itemName={task.title}
              value={task.projectId}
              options={available(projects, task.projectId)}
              onChange={(projectId) => change({ projectId }, 'project')}
            >
              <Place icon={FolderIcon} name={project} />
            </OptionProperty>
          )}
        </View>
      </Pressable>
      {dueDateSheet}
    </View>
  );
}
