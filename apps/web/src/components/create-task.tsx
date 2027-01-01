'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  available,
  DUE_DATE_NEEDED,
  ifActive,
  needsDueDate,
  newRepeat,
  NONE,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
  toOptions,
  toSchedule,
  type RepeatDraft,
} from '@personal-assistant/shared';
import { useRef, useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
  FormProperties,
} from '@/components/create-dialog';
import { DescriptionField } from '@/components/description';
import { FormDatePicker } from '@/components/date-picker';
import { OptionSelect } from '@/components/option-select';
import { SuggestedArea } from '@/components/suggested-area';
import {
  RepeatFields,
  RepeatPreview,
  RepeatSelect,
} from '@/components/repeat-fields';
import { Input } from '@/components/ui/input';
import { useAreaSuggestion } from '@/hooks/use-area-suggestion';
import { useCreateRecurringTask } from '@/hooks/use-recurring-task-mutations';
import { useCreateTask } from '@/hooks/use-task-mutations';

type FormProps = {
  /** The action a new task starts with. */
  action: Task['action'];
  /** The project and area it starts in, unless they are archived. */
  projectId?: string | null;
  areaId?: string | null;
  /** Starts as a recurring task. */
  repeats?: boolean;
  projects: Project[];
  areas: Area[];
};

export const CreateTask = ({
  startsOpen,
  ...props
}: FormProps & { startsOpen?: boolean }) => (
  <CreateDialog title="New task" fillsPhone startsOpen={startsOpen}>
    {(close) => <TaskForm {...props} onCreated={close} />}
  </CreateDialog>
);

function TaskForm({
  action: initialAction,
  projectId: initialProjectId = null,
  areaId: initialAreaId = null,
  repeats = false,
  projects,
  areas,
  onCreated,
}: FormProps & { onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [action, setAction] = useState(initialAction);
  const [status, setStatus] = useState<Task['status']>('not_started');
  const [priority, setPriority] = useState<Task['priority']>(null);
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [showsMissing, setShowsMissing] = useState(false);
  const dueDateButton = useRef<HTMLButtonElement>(null);
  const [projectId, setProjectId] = useState(
    ifActive(projects, initialProjectId),
  );
  const [ownAreaId, setOwnAreaId] = useState(ifActive(areas, initialAreaId));
  const [repeat, setRepeat] = useState<RepeatDraft | null>(() =>
    repeats ? newRepeat('week', null) : null,
  );
  // Kept while the form is open, so that trying again cannot create two.
  const [id] = useState(() => crypto.randomUUID());
  // Even choosing none is a choice, so nothing is suggested after it.
  const [hasChosenArea, setHasChosenArea] = useState(ownAreaId !== null);
  const create = useCreateTask();
  const createRecurring = useCreateRecurringTask();
  const project = projects.find(({ id }) => id === projectId);

  const isCreating = create.isPending || createRecurring.isPending;
  const suggested = useAreaSuggestion({
    taskId: id,
    title,
    areas,
    isWanted: projectId === null && !hasChosenArea && !isCreating,
  });

  function chooseArea(areaId: string | null) {
    setOwnAreaId(areaId);
    setHasChosenArea(true);
  }

  const isDueDateMissing = needsDueDate({ action, dueDate });
  const schedule = repeat && toSchedule(repeat);
  const showDueDateError = showsMissing && isDueDateMissing;

  function submit() {
    const text = {
      title,
      description: description.trim() || null,
      priority,
      projectId,
      // A task in a project takes the project's area.
      areaId: project ? null : ownAreaId,
    };
    if (repeat) {
      if (!schedule) {
        setShowsMissing(true);
        if (!repeat.startsOn) dueDateButton.current?.focus();
        return;
      }
      createRecurring.mutate(
        { id, ...text, schedule },
        { onSuccess: onCreated },
      );
      return;
    }
    if (isDueDateMissing) {
      setShowsMissing(true);
      dueDateButton.current?.focus();
      return;
    }
    create.mutate(
      { id, ...text, action, status, dueDate },
      { onSuccess: onCreated },
    );
  }

  return (
    <CreateForm
      canSubmit={title.trim() !== '' && !isCreating}
      onSubmit={submit}
    >
      <FormField id="title" label="Title">
        <Input
          id="title"
          required
          autoComplete="off"
          maxLength={500}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </FormField>
      <DescriptionField value={description} onChange={setDescription} />
      <FormProperties>
        {/* Further apart on a touch screen, so that the suggestion can be tapped. */}
        <div className="sm:grid sm:grid-cols-2 sm:gap-4 sm:pointer-coarse:gap-y-6">
          {/* A recurring task always starts as a scheduled one. */}
          {!repeat && (
            <>
              <FormField id="action" label="Action">
                <OptionSelect
                  id="action"
                  className="w-full"
                  value={action}
                  options={toOptions(actionLabels, actionColors)}
                  onChange={setAction}
                />
              </FormField>
              <FormField id="status" label="Status">
                <OptionSelect
                  id="status"
                  className="w-full"
                  value={status}
                  options={toOptions(statusLabels, statusColors)}
                  onChange={setStatus}
                />
              </FormField>
            </>
          )}
          <FormField id="priority" label="Priority">
            <OptionSelect
              id="priority"
              className="w-full"
              value={priority}
              options={[NONE, ...toOptions(priorityLabels, priorityColors)]}
              onChange={setPriority}
            />
          </FormField>
          {!repeat && (
            <FormField id="due-date" label="Due date">
              <FormDatePicker
                ref={dueDateButton}
                id="due-date"
                label="Due date"
                value={dueDate}
                onChange={setDueDate}
                aria-invalid={showDueDateError}
                aria-describedby={
                  showDueDateError ? 'due-date-error' : undefined
                }
              />
              {showDueDateError && (
                <p
                  id="due-date-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {DUE_DATE_NEEDED}
                </p>
              )}
            </FormField>
          )}
          <FormField id="project" label="Project">
            <OptionSelect
              id="project"
              className="w-full"
              value={projectId}
              options={available(projects)}
              onChange={setProjectId}
            />
          </FormField>
          <FormField
            id="area"
            label="Area"
            action={
              <SuggestedArea
                area={suggested}
                onAccept={({ id: areaId }) => {
                  chooseArea(areaId);
                  // The button is about to go, and would lose the focus.
                  document.getElementById('area')?.focus();
                }}
              />
            }
          >
            <OptionSelect
              id="area"
              className="w-full"
              disabled={project !== undefined}
              value={project ? project.areaId : ownAreaId}
              options={available(areas, project?.areaId)}
              onChange={chooseArea}
            />
          </FormField>
        </div>
        <div className="sm:grid sm:grid-cols-2 sm:gap-4">
          <RepeatSelect
            value={repeat}
            startsOn={dueDate}
            onChange={(next) => {
              setRepeat(next);
              setShowsMissing(false);
            }}
          />
          {repeat && (
            <RepeatFields
              value={repeat}
              onChange={setRepeat}
              startsOnButton={dueDateButton}
              showsMissing={showsMissing}
            />
          )}
        </div>
      </FormProperties>
      {schedule && <RepeatPreview schedule={schedule} query={schedule} />}
    </CreateForm>
  );
}
