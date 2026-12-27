import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  DESCRIPTION_MAX,
  isOverdue,
  TITLE_MAX,
} from '@personal-assistant/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import {
  ArchiveButton,
  DetailsPlaceholder,
  HeadingInput,
  SaveMessage,
  Times,
} from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { RefreshError } from '@/components/refresh-error';
import { TaskFields, type TaskFieldValues } from '@/components/task-fields';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { useItemText } from '@/hooks/use-item-text';
import { useToday } from '@/hooks/use-today';
import { areasQuery, projectsQuery, taskQuery } from '@/lib/api';
import { taskText } from '@/lib/item-text';
import { findInLists, isFromThisRun } from '@/lib/saved-lists';
import { update } from '@/lib/task-changes';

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
  return <DetailsPlaceholder kind="task" queries={queries} />;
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
  const { pending, change } = useFieldChanges<TaskFieldValues>(
    (changes, property) => update(task.id, changes, property),
  );
  const values = { ...task, ...pending };
  return (
    <FormScreen>
      {notice}
      <HeadingInput
        label="Title"
        text={title}
        maxLength={TITLE_MAX}
        editable={canEditText}
      />
      <TaskFields
        values={values}
        projects={projects}
        areas={areas}
        isOverdue={isOverdue(values, today)}
        onChange={change}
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
          value={description.value}
          onChangeText={description.change}
          onBlur={description.finish}
        />
        <SaveMessage status={description.status} />
      </View>
      <Times item={task} />
      <ArchiveButton kind="task" item={task} />
    </FormScreen>
  );
}
