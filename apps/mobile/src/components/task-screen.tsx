import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  DESCRIPTION_MAX,
  TITLE_MAX,
  errorMessage,
  formatTime,
  isOverdue,
  RequestError,
  type SaveStatus,
} from '@personal-assistant/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { FormScreen } from '@/components/form-screen';
import { LoadError } from '@/components/load-error';
import { RefreshError } from '@/components/refresh-error';
import { TaskFields, type TaskFieldValues } from '@/components/task-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useTaskText } from '@/hooks/use-task-text';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectsQuery, taskQuery } from '@/lib/api';
import { archiveOrRestore } from '@/lib/item-changes';
import { findInLists, isFromThisRun } from '@/lib/saved-lists';
import { update } from '@/lib/task-changes';
import { colors } from '@/lib/theme';

export function TaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const task = useQuery({
    ...taskQuery(id),
    // Shown at once, and the only copy when there is no connection.
    initialData: () => findInLists(queryClient, id)?.task,
    initialDataUpdatedAt: () => findInLists(queryClient, id)?.updatedAt,
  });
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const queries = [task, projects, areas];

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
  const error = queries.find((query) => query.error)?.error;
  if (error) {
    const isMissing =
      error instanceof RequestError && [400, 404].includes(error.status);
    return (
      <LoadError
        title={isMissing ? 'Task not found' : 'Could not load the task'}
        error={error}
        isRetrying={queries.some((query) => query.isFetching)}
        onRetry={() => queries.forEach((query) => void query.refetch())}
      />
    );
  }
  return (
    <View
      accessible
      accessibilityLabel="Loading task"
      className="flex-1 gap-4 bg-background p-4"
    >
      <View className="h-12 rounded-md bg-muted" />
      <View className="h-72 rounded-md bg-muted" />
    </View>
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
  const title = useTaskText(task, 'title');
  const description = useTaskText(task, 'description');
  const archive = useItemChange();
  const { mutateAsync } = useItemChange();
  // What was chosen, until it is saved. A failure returns to the saved value.
  const [pending, setPending] = useState<Partial<TaskFieldValues>>({});
  const values = { ...task, ...pending };

  async function change(changes: Partial<TaskFieldValues>, property: string) {
    setPending((current) => ({ ...current, ...changes }));
    try {
      await mutateAsync(update(task.id, changes, property));
    } catch {
      // Already shown in a toast.
    }
    setPending((current) => {
      const next = { ...current };
      for (const field of Object.keys(changes) as (keyof TaskFieldValues)[]) {
        // Another choice may have been made since.
        if (next[field] === changes[field]) delete next[field];
      }
      return next;
    });
  }

  const isArchived = task.archivedAt !== null;
  const ArchiveOrRestoreIcon = isArchived ? ArchiveRestoreIcon : ArchiveIcon;
  return (
    <FormScreen>
      {notice}
      <View className="gap-1">
        <Input
          multiline
          // A title is one line, however long, so Enter finishes it.
          submitBehavior="blurAndSubmit"
          returnKeyType="done"
          accessibilityLabel="Title"
          editable={canEditText}
          className="border-transparent bg-transparent px-0 text-2xl font-semibold"
          maxLength={TITLE_MAX}
          value={title.text}
          onChangeText={(text) => title.change(text.replace(/\n/g, ' '))}
          onBlur={title.finish}
        />
        <SaveMessage status={title.status} />
      </View>
      <TaskFields
        values={values}
        projects={projects}
        areas={areas}
        isOverdue={isOverdue(values, today)}
        onChange={(changes, property) => void change(changes, property)}
      />
      <View className="gap-2">
        <Text className="text-sm font-medium">Description</Text>
        <Input
          multiline
          // Grows with its text, so that only the screen scrolls.
          scrollEnabled={false}
          textAlignVertical="top"
          accessibilityLabel="Description"
          editable={canEditText}
          className="min-h-32"
          maxLength={DESCRIPTION_MAX}
          value={description.text}
          onChangeText={description.change}
          onBlur={description.finish}
        />
        <SaveMessage status={description.status} />
      </View>
      <View className="gap-1">
        <Time label="Created" time={task.createdAt} />
        <Time label="Updated" time={task.updatedAt} />
        <Time label="Completed" time={task.completedAt} />
        <Time label="Archived" time={task.archivedAt} />
      </View>
      <Button
        variant="outline"
        disabled={archive.isPending}
        onPress={() => archive.mutate(archiveOrRestore('task', task))}
      >
        <ArchiveOrRestoreIcon
          size={18}
          color={isArchived ? colors.foreground : colors.destructive}
        />
        <Text className={isArchived ? undefined : 'text-destructive'}>
          {isArchived ? 'Restore' : 'Archive'}
        </Text>
      </Button>
    </FormScreen>
  );
}

const SaveMessage = ({ status }: { status: SaveStatus }) => {
  if (status.state === 'failed') {
    return (
      <Text role="alert" className="text-sm text-destructive">
        Couldn&apos;t save. {errorMessage(status.error)}
      </Text>
    );
  }
  if (status.state === 'idle') return null;
  return (
    <Text className="text-sm text-muted-foreground">
      {status.state === 'saved' ? 'Saved' : 'Saving…'}
    </Text>
  );
};

const Time = ({ label, time }: { label: string; time: string | null }) =>
  time && (
    <Text className="text-sm text-muted-foreground">
      {label} {formatTime(time)}
    </Text>
  );
