import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  describeSchedule,
  taskDue,
  pastShortcuts,
  RequestError,
  TITLE_MAX,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { ArchiveTaskButton } from '@/components/archive-task-button';
import { DateField } from '@/components/date-field';
import {
  DescriptionInput,
  DetailsPlaceholder,
  HeadingInput,
  ItemHeader,
  Properties,
  Times,
} from '@/components/details';
import { Field } from '@/components/field';
import { FormScreen } from '@/components/form-screen';
import { RecurrenceNotes } from '@/components/recurrence-notes';
import { RefreshError } from '@/components/refresh-error';
import {
  TaskFields,
  type TaskFieldValues,
  useAskForDueDate,
} from '@/components/task-fields';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { useItemText } from '@/hooks/use-item-text';
import { useTask } from '@/hooks/use-task';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectsQuery } from '@/lib/api';
import { taskText } from '@/lib/item-text';
import { isFromThisRun } from '@/lib/saved-lists';
import { update } from '@/lib/task-changes';

export function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const task = useTask(id);
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const queries = [task, projects, areas];

  // Pausing a recurring task hides its upcoming one, and so does reopening the
  // one before, but this may already have been loaded.
  const recurringId = task.data?.recurrence?.recurringTaskId;
  if (
    recurringId &&
    task.error instanceof RequestError &&
    task.error.status === 404
  ) {
    return <HiddenTask recurringId={recurringId} />;
  }
  if (task.data && projects.data && areas.data) {
    return (
      <TaskEditor
        key={id}
        task={task.data}
        projects={projects.data}
        areas={areas.data}
        canEditText={isFromThisRun(task.dataUpdatedAt)}
        notice={<RefreshError name="this task" queries={queries} />}
      />
    );
  }
  return <DetailsPlaceholder kind="task" queries={queries} />;
}

function HiddenTask({ recurringId }: { recurringId: string }) {
  const router = useRouter();
  return (
    <View className="flex-1 justify-center gap-4 bg-background p-6">
      <Text className="text-center text-muted-foreground">
        This task is hidden for now. Its recurring task shows what is next.
      </Text>
      <Button
        size="sm"
        className="self-center"
        onPress={() =>
          router.replace({
            pathname: '/recurring-tasks/[id]',
            params: { id: recurringId },
          })
        }
      >
        <Text>Open the recurring task</Text>
      </Button>
    </View>
  );
}

/** How often a task repeats, or a way to make it. */
function RepeatsField({ task }: { task: Task }) {
  const router = useRouter();
  const { recurrence } = task;
  // The API refuses to repeat these.
  if (!recurrence && (task.completedAt || task.archivedAt)) return null;
  const text = recurrence
    ? describeSchedule(recurrence.schedule)
    : 'Doesn’t repeat';
  return (
    <Field
      label="Repeats"
      value={text}
      onPress={() =>
        recurrence
          ? router.navigate({
              pathname: '/recurring-tasks/[id]',
              params: { id: recurrence.recurringTaskId },
            })
          : router.navigate({
              pathname: '/tasks/[id]/repeat',
              params: { id: task.id },
            })
      }
    >
      <Text className={recurrence ? 'shrink underline' : 'shrink'}>{text}</Text>
    </Field>
  );
}

/** Shows a task. Everything can be edited in place, and saves by itself. */
function TaskEditor({
  task,
  projects,
  areas,
  canEditText,
  notice,
}: {
  task: Task;
  projects: Project[];
  areas: Area[];
  /**
   * False until an old copy has been refreshed. Text saves by itself, so
   * editing an old copy could replace what was written on another device.
   */
  canEditText: boolean;
  notice: ReactNode;
}) {
  const today = useToday();
  const title = useItemText(taskText(task.id, 'title'), task.title);
  const description = useItemText(
    taskText(task.id, 'description'),
    task.description ?? '',
  );
  // What was chosen is shown while it is being saved.
  const { pending, change: save } = useFieldChanges<
    TaskFieldValues & { finishedOn?: string }
  >((changes, property) => update(task.id, changes, property));
  const values = { ...task, ...pending };
  const { change, dueDateSheet } = useAskForDueDate(values, save);
  return (
    <FormScreen>
      <ItemHeader
        kind="task"
        item={task}
        button={<ArchiveTaskButton task={task} />}
      />
      {notice}
      <HeadingInput
        label="Title"
        text={title}
        maxLength={TITLE_MAX}
        editable={canEditText}
      />
      {task.recurrence && !task.completedAt && (
        <RecurrenceNotes task={task} recurrence={task.recurrence} />
      )}
      <Properties>
        <TaskFields
          values={values}
          projects={projects}
          areas={areas}
          due={taskDue(values, today)}
          canOpenPlaces
          onChange={change}
        />
        {task.finishedOn && (
          <DateField
            label={values.status === 'not_doing' ? 'Skipped on' : 'Done on'}
            value={values.finishedOn}
            shortcuts={pastShortcuts}
            isRequired
            onChange={(finishedOn) =>
              finishedOn && save({ finishedOn }, 'finish date')
            }
          />
        )}
        <RepeatsField task={task} />
      </Properties>
      {dueDateSheet}
      <DescriptionInput
        kind="task"
        item={task}
        text={description}
        editable={canEditText}
      />
      <Times item={task} />
    </FormScreen>
  );
}
