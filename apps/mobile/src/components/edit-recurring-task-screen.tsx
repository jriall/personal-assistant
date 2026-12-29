import type {
  Area,
  Project,
  RecurringTask,
} from '@personal-assistant/api-client';
import {
  changedSettings,
  TITLE_MAX,
  toRecurringTaskDraft,
  toSchedule,
  type RecurringTaskDraft,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { LeaveForm } from '@/components/leave-form';
import { DescriptionField, TextField } from '@/components/text-field';
import { DetailsPlaceholder } from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { OptionField } from '@/components/option-field';
import { PlaceFields } from '@/components/place-fields';
import {
  OftenField,
  RepeatFields,
  RepeatPreview,
} from '@/components/repeat-fields';
import { priorityOptions } from '@/components/task-fields';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useRecurringTask } from '@/hooks/use-recurring-task';
import { areasQuery, projectsQuery } from '@/lib/api';
import { updateRecurring } from '@/lib/recurring-task-changes';
import { isFromThisRun } from '@/lib/saved-lists';

export function EditRecurringTaskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const recurring = useRecurringTask(id);
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  if (
    recurring.data &&
    projects.data &&
    areas.data &&
    // An old copy could replace newer changes.
    isFromThisRun(recurring.dataUpdatedAt)
  ) {
    return (
      <SettingsForm
        key={id}
        recurring={recurring.data}
        projects={projects.data}
        areas={areas.data}
      />
    );
  }
  return (
    <DetailsPlaceholder
      kind="recurring task"
      queries={[recurring, projects, areas]}
    />
  );
}

/**
 * Changes a recurring task, then goes back. Saved with a button, unlike other
 * items, because it also changes the upcoming task and can move its date.
 */
function SettingsForm({
  recurring,
  projects,
  areas,
}: {
  recurring: RecurringTask;
  projects: Project[];
  areas: Area[];
}) {
  const { mutate, isPending, isSuccess } = useItemChange();
  // Only what has been edited, so that the rest stays up to date.
  const [edits, setEdits] = useState<Partial<RecurringTaskDraft>>({});
  const [showsMissing, setShowsMissing] = useState(false);
  const values = { ...toRecurringTaskDraft(recurring), ...edits };
  const edit = (changes: Partial<RecurringTaskDraft>) =>
    setEdits((current) => ({ ...current, ...changes }));

  const schedule = toSchedule(values.repeat);
  const changes = changedSettings(recurring, values);
  const isChanged = !changes || Object.keys(changes).length > 0;

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    if (changes) mutate(updateRecurring(recurring.id, changes));
    else setShowsMissing(true);
  }

  return (
    <FormScreen>
      <Text className="text-sm text-muted-foreground">
        Changes apply to the upcoming task and all later ones, but keep anything
        you already changed on the upcoming one.
      </Text>
      <TextField
        label="Title"
        maxLength={TITLE_MAX}
        value={values.title}
        onChangeText={(title) => edit({ title })}
      />
      <DescriptionField
        markdown={values.description}
        onChange={(description) => edit({ description })}
      />
      <View>
        <OftenField
          value={values.repeat}
          onChange={(repeat) => edit({ repeat })}
        />
        <RepeatFields
          value={values.repeat}
          showsMissing={showsMissing}
          onChange={(repeat) => edit({ repeat })}
        />
        <OptionField
          label="Priority"
          value={values.priority}
          options={priorityOptions}
          onChange={(priority) => edit({ priority })}
        />
        <PlaceFields
          values={values}
          projects={projects}
          areas={areas}
          onChange={edit}
        />
      </View>
      {schedule && changes?.schedule && (
        <RepeatPreview
          schedule={schedule}
          query={{ ...changes.schedule, recurringTaskId: recurring.id }}
        />
      )}
      <Button
        disabled={
          !isChanged || values.title.trim() === '' || isPending || isSuccess
        }
        onPress={submit}
      >
        <Text>{isPending ? 'Saving…' : 'Save'}</Text>
      </Button>
      <LeaveForm
        item="recurring task"
        hasText={isChanged}
        isSaved={isSuccess}
        isNew={false}
      />
    </FormScreen>
  );
}
