'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCreateTask } from '@/hooks/use-task-mutations';
import { available, ifActive, NONE, toOptions } from '@/lib/options';
import {
  actionColors,
  actionLabels,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
} from '@/lib/tasks';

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
  const [dueDate, setDueDate] = useState('');
  const [projectId, setProjectId] = useState(
    ifActive(projects, initialProjectId),
  );
  const [ownAreaId, setOwnAreaId] = useState(ifActive(areas, initialAreaId));
  const create = useCreateTask();
  const project = projects.find(({ id }) => id === projectId);

  function submit() {
    create.mutate(
      {
        title,
        description: description.trim() || null,
        action,
        status,
        priority,
        dueDate: dueDate || null,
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
          maxLength={10_000}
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
          <Input
            id="due-date"
            type="date"
            required={action === 'scheduled'}
            min="2000-01-01"
            max="9999-12-31"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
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
