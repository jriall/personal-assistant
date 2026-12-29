'use client';

import type {
  Area,
  Project,
  RecurringTask,
  UpdateRecurringTask,
} from '@personal-assistant/api-client';
import {
  available,
  DESCRIPTION_MAX,
  NONE,
  priorityColors,
  priorityLabels,
  TITLE_MAX,
  toOptions,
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
import {
  changedParts,
  toRepeatDraft,
  toSchedule,
  type RepeatDraft,
} from '@/lib/repeat';

type Values = {
  title: string;
  description: string;
  priority: RecurringTask['priority'];
  projectId: string | null;
  areaId: string | null;
  repeat: RepeatDraft;
};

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
  const [edits, setEdits] = useState<Partial<Values>>({});
  const [showsMissing, setShowsMissing] = useState(false);
  const startsOnButton = useRef<HTMLButtonElement>(null);
  const save = useUpdateRecurringTask(recurring);

  const saved: Values = {
    title: recurring.title,
    description: recurring.description ?? '',
    priority: recurring.priority,
    projectId: recurring.projectId,
    // In a project, this is the project's.
    areaId: recurring.projectId ? null : recurring.areaId,
    repeat: toRepeatDraft(recurring.schedule),
  };
  const values = { ...saved, ...edits };
  const edit = (changes: Partial<Values>) =>
    setEdits((current) => ({ ...current, ...changes }));

  const project = projects.find(({ id }) => id === values.projectId);
  const schedule = toSchedule(values.repeat);
  const scheduleChanges = schedule
    ? changedParts(recurring.schedule, schedule)
    : {};
  const isScheduleChanged = Object.keys(scheduleChanges).length > 0;

  const changes: UpdateRecurringTask = {
    ...(values.title.trim() !== saved.title && { title: values.title }),
    ...(values.description.trim() !== saved.description.trim() && {
      description: values.description.trim() || null,
    }),
    ...(values.priority !== saved.priority && { priority: values.priority }),
    // They count as one, because only one can be set.
    ...((values.projectId !== saved.projectId ||
      values.areaId !== saved.areaId) && {
      projectId: values.projectId,
      areaId: values.projectId ? null : values.areaId,
    }),
    ...(isScheduleChanged && { schedule: scheduleChanges }),
  };
  const isChanged = !schedule || Object.keys(changes).length > 0;
  const canSave = isChanged && values.title.trim() !== '' && !save.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    if (!schedule) {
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
      {schedule && isScheduleChanged && (
        <RepeatPreview
          schedule={schedule}
          query={{ ...scheduleChanges, recurringTaskId: recurring.id }}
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
