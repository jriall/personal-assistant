'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { PlusIcon } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { OptionSelect } from '@/components/option-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreateTask } from '@/hooks/use-task-mutations';
import { available, NONE, toOptions } from '@/lib/options';
import { actionLabels, priorityLabels, statusLabels } from '@/lib/tasks';

type FormProps = {
  /** The action a new task starts with. */
  action: Task['action'];
  projects: Project[];
  areas: Area[];
};

export function CreateTask(props: FormProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button size="icon" aria-label="New task" title="New task" />}
      >
        <PlusIcon />
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New task</DialogTitle>
        </DialogHeader>
        <CreateForm {...props} onCreated={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function CreateForm({
  action: initialAction,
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
  const [projectId, setProjectId] = useState<string | null>(null);
  const [ownAreaId, setOwnAreaId] = useState<string | null>(null);
  const create = useCreateTask();
  const project = projects.find(({ id }) => id === projectId);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || create.isPending) return;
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
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field id="title" label="Title">
        <Input
          id="title"
          required
          autoComplete="off"
          maxLength={500}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <Field id="description" label="Description">
        <Textarea
          id="description"
          maxLength={10_000}
          className="max-h-60"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field id="action" label="Action">
          <OptionSelect
            id="action"
            className="w-full"
            value={action}
            options={toOptions(actionLabels)}
            onChange={setAction}
          />
        </Field>
        <Field id="status" label="Status">
          <OptionSelect
            id="status"
            className="w-full"
            value={status}
            options={toOptions(statusLabels)}
            onChange={setStatus}
          />
        </Field>
        <Field id="priority" label="Priority">
          <OptionSelect
            id="priority"
            className="w-full"
            value={priority}
            options={[NONE, ...toOptions(priorityLabels)]}
            onChange={setPriority}
          />
        </Field>
        <Field id="due-date" label="Due date">
          <Input
            id="due-date"
            type="date"
            required={action === 'scheduled'}
            min="2000-01-01"
            max="9999-12-31"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </Field>
        <Field id="project" label="Project">
          <OptionSelect
            id="project"
            className="w-full"
            value={projectId}
            options={available(projects)}
            onChange={setProjectId}
          />
        </Field>
        <Field id="area" label="Area">
          <OptionSelect
            id="area"
            className="w-full"
            disabled={project !== undefined}
            value={project ? project.areaId : ownAreaId}
            options={available(areas, project?.areaId)}
            onChange={setOwnAreaId}
          />
        </Field>
      </div>
      <DialogFooter>
        <Button type="submit" disabled={!title.trim() || create.isPending}>
          Create
        </Button>
      </DialogFooter>
    </form>
  );
}

const Field = ({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) => (
  <div className="flex min-w-0 flex-col gap-2">
    <Label htmlFor={id}>{label}</Label>
    {children}
  </div>
);
