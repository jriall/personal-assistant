'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { CalendarIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { DatePicker } from '@/components/date-picker';
import { OptionSelect } from '@/components/option-select';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCreateTask } from '@/hooks/use-task-mutations';
import { available, EMPTY, ifActive, NONE, toOptions } from '@/lib/options';
import {
  actionColors,
  actionLabels,
  formatDate,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
  DESCRIPTION_MAX,
} from '@/lib/tasks';
import { cn } from '@/lib/utils';

type FormProps = {
  /** The action a new task starts with. */
  action: Task['action'];
  /** The project and area it starts in, unless they are archived. */
  projectId?: string | null;
  areaId?: string | null;
  projects: Project[];
  areas: Area[];
};

export const CreateTask = (props: FormProps) => (
  <CreateDialog title="New task">
    {(close) => <TaskForm {...props} onCreated={close} />}
  </CreateDialog>
);

function TaskForm({
  action: initialAction,
  projectId: initialProjectId = null,
  areaId: initialAreaId = null,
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
  const create = useCreateTask();
  const project = projects.find(({ id }) => id === projectId);

  const isDueDateMissing = action === 'scheduled' && dueDate === null;
  const showDueDateError = showsMissing && isDueDateMissing;

  function submit() {
    if (isDueDateMissing) {
      setShowsMissing(true);
      dueDateButton.current?.focus();
      return;
    }
    create.mutate(
      {
        title,
        description: description.trim() || null,
        action,
        status,
        priority,
        dueDate,
        projectId,
        // A task in a project takes the project's area.
        areaId: project ? null : ownAreaId,
      },
      { onSuccess: onCreated },
    );
  }

  return (
    <CreateForm
      canSubmit={title.trim() !== '' && !create.isPending}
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
      <FormField id="description" label="Description">
        <Textarea
          id="description"
          maxLength={DESCRIPTION_MAX}
          className="max-h-60"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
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
        <FormField id="priority" label="Priority">
          <OptionSelect
            id="priority"
            className="w-full"
            value={priority}
            options={[NONE, ...toOptions(priorityLabels, priorityColors)]}
            onChange={setPriority}
          />
        </FormField>
        <FormField id="due-date" label="Due date">
          <DatePicker
            ref={dueDateButton}
            id="due-date"
            label="Due date"
            value={dueDate}
            onChange={setDueDate}
            aria-invalid={showDueDateError}
            aria-describedby={showDueDateError ? 'due-date-error' : undefined}
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'w-full justify-between border-input bg-card font-normal hover:bg-card aria-expanded:bg-card',
            )}
          >
            {dueDate ? formatDate(dueDate) : EMPTY}
            <CalendarIcon className="text-muted-foreground" />
          </DatePicker>
          {showDueDateError && (
            <p
              id="due-date-error"
              role="alert"
              className="text-sm text-destructive"
            >
              A scheduled task needs a due date
            </p>
          )}
        </FormField>
        <FormField id="project" label="Project">
          <OptionSelect
            id="project"
            className="w-full"
            value={projectId}
            options={available(projects)}
            onChange={setProjectId}
          />
        </FormField>
        <FormField id="area" label="Area">
          <OptionSelect
            id="area"
            className="w-full"
            disabled={project !== undefined}
            value={project ? project.areaId : ownAreaId}
            options={available(areas, project?.areaId)}
            onChange={setOwnAreaId}
          />
        </FormField>
      </div>
    </CreateForm>
  );
}
