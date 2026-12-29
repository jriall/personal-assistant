'use client';

import type {
  Area,
  Project,
  RecurringTask,
} from '@personal-assistant/api-client';
import {
  available,
  changedSettings,
  DESCRIPTION_MAX,
  NONE,
  priorityColors,
  priorityLabels,
  TITLE_MAX,
  toOptions,
  toRecurringTaskDraft,
  toSchedule,
  type RecurringTaskDraft,
} from '@personal-assistant/shared';
import { useRef, useState, type FormEvent } from 'react';
import { FormField } from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';
import {
  OftenSelect,
  RepeatFields,
  RepeatPreview,
} from '@/components/repeat-fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateRecurringTask } from '@/hooks/use-recurring-task-mutations';

/**
 * Changes a recurring task. Saved with a button, unlike other items, because it
 * also changes the upcoming task and can move its date.
 */
export function RecurringTaskForm({
  recurring,
  projects,
  areas,
}: {
  recurring: RecurringTask;
  projects: Project[];
  areas: Area[];
}) {
  // Only what has been edited, so that the rest stays up to date.
  const [edits, setEdits] = useState<Partial<RecurringTaskDraft>>({});
  const [showsMissing, setShowsMissing] = useState(false);
  const startsOnButton = useRef<HTMLButtonElement>(null);
  const save = useUpdateRecurringTask(recurring);

  const saved = toRecurringTaskDraft(recurring);
  const values = { ...saved, ...edits };
  const edit = (changes: Partial<RecurringTaskDraft>) =>
    setEdits((current) => ({ ...current, ...changes }));

  const project = projects.find(({ id }) => id === values.projectId);
  const schedule = toSchedule(values.repeat);
  const changes = changedSettings(recurring, values);
  const isChanged = !changes || Object.keys(changes).length > 0;
  const canSave = isChanged && values.title.trim() !== '' && !save.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    if (!changes) {
      setShowsMissing(true);
      if (!values.repeat.startsOn) startsOnButton.current?.focus();
      return;
    }
    save.mutate(changes, { onSuccess: () => setEdits({}) });
  }

  return (
    <form onSubmit={submit} className="flex max-w-2xl flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Changes apply to the upcoming task and all later ones, but keep anything
        you already changed on the upcoming one.
      </p>
      <FormField id="title" label="Title">
        <Input
          id="title"
          required
          autoComplete="off"
          maxLength={TITLE_MAX}
          value={values.title}
          onChange={({ target }) => edit({ title: target.value })}
        />
      </FormField>
      <FormField id="description" label="Description">
        <Textarea
          id="description"
          maxLength={DESCRIPTION_MAX}
          className="max-h-60"
          value={values.description}
          onChange={({ target }) => edit({ description: target.value })}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <OftenSelect
          value={values.repeat}
          onChange={(repeat) => edit({ repeat })}
        />
        <RepeatFields
          value={values.repeat}
          onChange={(repeat) => edit({ repeat })}
          startsOnButton={startsOnButton}
          showsMissing={showsMissing}
        />
        <FormField id="priority" label="Priority">
          <OptionSelect
            id="priority"
            className="w-full"
            value={values.priority}
            options={[NONE, ...toOptions(priorityLabels, priorityColors)]}
            onChange={(priority) => edit({ priority })}
          />
        </FormField>
        <FormField id="project" label="Project">
          <OptionSelect
            id="project"
            className="w-full"
            value={values.projectId}
            options={available(projects, saved.projectId)}
            onChange={(projectId) => edit({ projectId })}
          />
        </FormField>
        <FormField id="area" label="Area">
          <OptionSelect
            id="area"
            className="w-full"
            disabled={project !== undefined}
            value={project ? project.areaId : values.areaId}
            options={available(areas, project?.areaId ?? saved.areaId)}
            onChange={(areaId) => edit({ areaId })}
          />
        </FormField>
      </div>
      {schedule && changes?.schedule && (
        <RepeatPreview
          schedule={schedule}
          query={{ ...changes.schedule, recurringTaskId: recurring.id }}
        />
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={!canSave}>
          Save
        </Button>
        {isChanged && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setEdits({});
              setShowsMissing(false);
            }}
          >
            Discard changes
          </Button>
        )}
      </div>
    </form>
  );
}
