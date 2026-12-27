import type { Area, Project } from '@personal-assistant/api-client';
import {
  actionForNewTask,
  DESCRIPTION_MAX,
  TITLE_MAX,
  findView,
  ifActive,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { FormScreen } from '@/components/form-screen';
import { LoadError } from '@/components/load-error';
import { TaskFields, type TaskFieldValues } from '@/components/task-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useLeaveForm } from '@/hooks/use-leave-form';
import { areasQuery, projectsQuery } from '@/lib/api';
import { create } from '@/lib/task-changes';

export function NewTaskScreen() {
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const error = projects.error ?? areas.error;
  if (projects.data && areas.data) {
    return <TaskForm projects={projects.data} areas={areas.data} />;
  }
  return error ? (
    <LoadError
      title="Could not load your projects and areas"
      error={error}
      isRetrying={projects.isFetching || areas.isFetching}
      onRetry={() => {
        void projects.refetch();
        void areas.refetch();
      }}
    />
  ) : (
    <View className="flex-1 bg-background" />
  );
}

function TaskForm({ projects, areas }: { projects: Project[]; areas: Area[] }) {
  const params = useLocalSearchParams<{
    action?: string;
    projectId?: string;
    areaId?: string;
  }>();
  const { mutate, isPending, isSuccess } = useItemChange();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<TaskFieldValues>({
    action: actionForNewTask(findView(params.action ?? null).view),
    status: 'not_started',
    priority: null,
    dueDate: null,
    projectId: ifActive(projects, params.projectId ?? null),
    areaId: ifActive(areas, params.areaId ?? null),
  });
  const [showsMissing, setShowsMissing] = useState(false);
  const isDueDateMissing =
    fields.action === 'scheduled' && fields.dueDate === null;

  useLeaveForm({
    item: 'task',
    hasText: title.trim() !== '' || description.trim() !== '',
    isCreated: isSuccess,
  });

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    if (isDueDateMissing) {
      setShowsMissing(true);
      return;
    }
    mutate(
      create({
        ...fields,
        title,
        description: description.trim() ? description : null,
        areaId: fields.projectId ? null : fields.areaId,
      }),
    );
  }

  return (
    <FormScreen>
      <View className="gap-2">
        <Text className="text-sm font-medium">Title</Text>
        <Input
          autoFocus
          accessibilityLabel="Title"
          maxLength={TITLE_MAX}
          value={title}
          onChangeText={setTitle}
        />
      </View>
      <View className="gap-2">
        <Text className="text-sm font-medium">Description</Text>
        <Input
          multiline
          textAlignVertical="top"
          accessibilityLabel="Description"
          className="min-h-24"
          maxLength={DESCRIPTION_MAX}
          value={description}
          onChangeText={setDescription}
        />
      </View>
      <TaskFields
        values={fields}
        projects={projects}
        areas={areas}
        isOverdue={false}
        dueDateError={
          showsMissing && isDueDateMissing
            ? 'A scheduled task needs a due date'
            : undefined
        }
        onChange={(changes) => setFields({ ...fields, ...changes })}
      />
      <Button
        disabled={title.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
    </FormScreen>
  );
}
