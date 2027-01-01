import type { Area, Project } from '@personal-assistant/api-client';
import {
  actionForNewTask,
  DUE_DATE_NEEDED,
  TITLE_MAX,
  findView,
  ifActive,
  needsDueDate,
  newRepeat,
  toSchedule,
  type RepeatDraft,
} from '@personal-assistant/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useNetworkState } from 'expo-network';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { CompactFields } from '@/components/field';
import { FormScreen } from '@/components/form-screen';
import { LeaveForm } from '@/components/leave-form';
import { LoadError } from '@/components/load-error';
import {
  RepeatField,
  RepeatFields,
  RepeatPreview,
} from '@/components/repeat-fields';
import { SuggestedArea } from '@/components/suggested-area';
import { TaskFields, type TaskFieldValues } from '@/components/task-fields';
import { DescriptionField, TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Text } from '@/components/ui/text';
import { useAreaSuggestion } from '@/hooks/use-area-suggestion';
import { useItemChange } from '@/hooks/use-item-change';
import { areasQuery, projectsQuery } from '@/lib/api';
import { createRecurring } from '@/lib/recurring-task-changes';
import { create } from '@/lib/task-changes';
import { forgetWaitingTasks, getWaitingTasks } from '@/lib/waiting-tasks';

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
    /** Starts as a recurring task. */
    repeats?: string;
    /** Changes one that the API refused, instead of starting another. */
    waitingId?: string;
  }>();
  const [refused] = useState(
    () =>
      getWaitingTasks().find(({ task }) => task.id === params.waitingId)?.task,
  );
  const queryClient = useQueryClient();
  const { mutate, isPending, isSuccess } = useItemChange();
  const [title, setTitle] = useState(refused?.title ?? '');
  const [description, setDescription] = useState(refused?.description ?? '');
  const [fields, setFields] = useState<TaskFieldValues>({
    action:
      refused?.action ?? actionForNewTask(findView(params.action ?? null).view),
    status: refused?.status ?? 'not_started',
    priority: refused?.priority ?? null,
    dueDate: refused?.dueDate ?? null,
    projectId: ifActive(
      projects,
      refused?.projectId ?? params.projectId ?? null,
    ),
    areaId: ifActive(areas, refused?.areaId ?? params.areaId ?? null),
  });
  const [repeat, setRepeat] = useState<RepeatDraft | null>(() =>
    params.repeats ? newRepeat('week', null) : null,
  );
  // Kept while the form is open, so that trying again cannot create two.
  const [id] = useState(() => refused?.id ?? randomUUID());
  const [showsMissing, setShowsMissing] = useState(false);
  // Setting it back to none is a choice too, so nothing is suggested after it.
  const [hasChosenArea, setHasChosenArea] = useState(fields.areaId !== null);
  // Unknown for a moment at first.
  const isOffline = useNetworkState().isConnected === false;
  const suggested = useAreaSuggestion({
    taskId: id,
    title,
    areas,
    isWanted:
      fields.projectId === null &&
      !hasChosenArea &&
      !refused &&
      !isOffline &&
      !isPending &&
      !isSuccess,
  });
  const schedule = repeat && toSchedule(repeat);
  const isDueDateMissing = !repeat && needsDueDate(fields);

  function change(changes: Partial<TaskFieldValues>) {
    setFields({ ...fields, ...changes });
    if (changes.areaId !== undefined) setHasChosenArea(true);
  }

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    if (isDueDateMissing || (repeat && !schedule)) {
      setShowsMissing(true);
      return;
    }
    const { priority, projectId } = fields;
    const values = {
      id,
      title,
      description: description.trim() ? description : null,
      priority,
      projectId,
      areaId: projectId ? null : fields.areaId,
    };
    mutate(
      schedule
        ? createRecurring({ ...values, schedule })
        : create(queryClient, { ...fields, ...values }),
    );
  }

  return (
    <FormScreen>
      <TextField
        label="Title"
        autoFocus
        maxLength={TITLE_MAX}
        value={title}
        onChangeText={setTitle}
      />
      <DescriptionField
        markdown={refused?.description ?? ''}
        onChange={setDescription}
      />
      <CompactFields>
        <TaskFields
          values={fields}
          projects={projects}
          areas={areas}
          isRepeating={repeat !== null}
          dueDateError={
            showsMissing && isDueDateMissing ? DUE_DATE_NEEDED : undefined
          }
          areaSuggestion={
            <SuggestedArea
              area={suggested}
              onAccept={({ id: areaId }) => change({ areaId })}
            />
          }
          onChange={change}
        />
        {!refused && (
          <>
            <RepeatField
              value={repeat}
              startsOn={fields.dueDate}
              onChange={(next) => {
                setRepeat(next);
                setShowsMissing(false);
              }}
            />
            {repeat && (
              <RepeatFields
                value={repeat}
                showsMissing={showsMissing}
                onChange={setRepeat}
              />
            )}
          </>
        )}
      </CompactFields>
      {schedule && <RepeatPreview schedule={schedule} query={schedule} />}
      <Button
        disabled={title.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
      {refused && <DiscardButton id={id} />}
      <LeaveForm
        item="task"
        isNew={!refused}
        hasText={
          refused
            ? title !== refused.title ||
              description !== (refused.description ?? '')
            : title.trim() !== '' || description.trim() !== ''
        }
        isSaved={isSuccess}
      />
    </FormScreen>
  );
}

/** Gives up on a task that the API refused. */
function DiscardButton({ id }: { id: string }) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        variant="destructive"
        className="self-start"
        onPress={() => setIsAsking(true)}
      >
        <Text>Discard task</Text>
      </Button>
      <ConfirmDialog
        title="Discard this task?"
        description="It is only on this phone, so it cannot be recovered."
        confirmLabel="Discard"
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onConfirm={() => {
          setIsAsking(false);
          forgetWaitingTasks([id]);
          router.back();
        }}
      />
    </>
  );
}
