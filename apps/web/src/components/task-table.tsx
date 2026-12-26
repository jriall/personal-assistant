'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import { ArchiveIcon } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { EditTask } from '@/components/edit-task';
import {
  DateCell,
  EMPTY,
  SelectCell,
  TextCell,
  type Option,
} from '@/components/editable-cells';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useArchiveTask, useUpdateTask } from '@/hooks/use-task-mutations';
import {
  actionLabels,
  isOverdue,
  priorityLabels,
  statusLabels,
} from '@/lib/tasks';

type Lists = { projects: Project[]; areas: Area[] };

export function TaskTable({
  tasks,
  empty,
  ...lists
}: Lists & { tasks: Task[]; empty: string }) {
  const container = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<Element>(null);
  const [opened, setOpened] = useState<Task | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  // A change can move the task being edited to another tab. Keep keyboard users
  // in the list instead of sending them back to the top of the page.
  useEffect(() => {
    const wasRemoved = lastFocused.current?.isConnected === false;
    if (wasRemoved && document.activeElement === document.body) {
      container.current?.focus({ preventScroll: true });
    }
  }, [tasks]);

  return (
    <>
      <div
        ref={container}
        tabIndex={-1}
        className="outline-none"
        onFocus={(event) => (lastFocused.current = event.target)}
      >
        {tasks.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">{empty}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-full">Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Due date</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Area</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>
                  <span className="sr-only">Open or archive</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  {...lists}
                  onOpen={() => {
                    setOpened(task);
                    setIsOpen(true);
                  }}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        {opened && (
          <EditTask
            key={opened.id}
            task={opened}
            onSaved={() => setIsOpen(false)}
          />
        )}
      </Dialog>
    </>
  );
}

function TaskRow({
  task,
  projects,
  areas,
  onOpen,
}: Lists & { task: Task; onOpen: () => void }) {
  const archive = useArchiveTask(task);
  const wasEditing = useRef(false);

  function openFromWhiteSpace({ target, currentTarget }: MouseEvent) {
    // React also reports clicks in this row's dropdowns, which are elsewhere on
    // the page.
    const isInRow = target instanceof Element && currentTarget.contains(target);
    if (!isInRow || target.closest('button, input')) return;
    // Clicking away from a field only finishes editing it.
    if (!wasEditing.current) onOpen();
  }

  return (
    <TableRow
      className="cursor-pointer"
      onPointerDown={() => {
        wasEditing.current = document.activeElement instanceof HTMLInputElement;
      }}
      onClick={openFromWhiteSpace}
    >
      <TableCell className="min-w-60 whitespace-normal">
        <TitleCell task={task} />
      </TableCell>
      <TableCell>
        <ChoiceCell
          task={task}
          field="status"
          name="status"
          options={toOptions(statusLabels)}
        />
      </TableCell>
      <TableCell>
        <ChoiceCell
          task={task}
          field="priority"
          name="priority"
          options={[NONE, ...toOptions(priorityLabels)]}
        />
      </TableCell>
      <TableCell>
        <DueDateCell task={task} />
      </TableCell>
      <TableCell>
        <ChoiceCell
          task={task}
          field="projectId"
          name="project"
          options={available(projects, task.projectId)}
        />
      </TableCell>
      <TableCell>
        {task.projectId ? (
          // The API gives a task in a project the project's area.
          <span title="Set by the project">
            {areas.find(({ id }) => id === task.areaId)?.name ?? EMPTY}
          </span>
        ) : (
          <ChoiceCell
            task={task}
            field="areaId"
            name="area"
            options={available(areas, task.areaId)}
          />
        )}
      </TableCell>
      <TableCell>
        <ChoiceCell
          task={task}
          field="action"
          name="action"
          options={toOptions(actionLabels)}
        />
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          {/* White space cannot be reached by keyboard. */}
          <Button
            variant="outline"
            size="sm"
            className="sr-only focus:not-sr-only focus:px-2.5"
            aria-label={`Open ${task.title}`}
            onClick={onOpen}
          >
            Open
          </Button>
          {task.archivedAt === null && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Archive ${task.title}`}
              title="Archive"
              disabled={archive.isPending}
              onClick={() => archive.mutate(undefined)}
            >
              <ArchiveIcon />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function TitleCell({ task }: { task: Task }) {
  const save = useUpdateTask(task, 'title');
  return (
    <TextCell
      label="Title"
      value={task.title}
      maxLength={500}
      isSaving={save.isPending}
      onSave={(title, onSuccess) => save.mutate({ title }, { onSuccess })}
    />
  );
}

function DueDateCell({ task }: { task: Task }) {
  const save = useUpdateTask(task, 'due date');
  return (
    <DateCell
      label={`Due date of ${task.title}`}
      value={current(save, task, 'dueDate')}
      note={
        isOverdue(task) && (
          <span className="ml-2 font-medium text-destructive">Overdue</span>
        )
      }
      onSave={(dueDate) => save.mutate({ dueDate })}
    />
  );
}

type ChoiceField = 'action' | 'status' | 'priority' | 'projectId' | 'areaId';

function ChoiceCell<Field extends ChoiceField>({
  task,
  field,
  name,
  options,
}: {
  task: Task;
  field: Field;
  name: string;
  options: Option<Task[Field]>[];
}) {
  const save = useUpdateTask(task, name);
  return (
    <SelectCell
      label={`${name.charAt(0).toUpperCase()}${name.slice(1)} of ${task.title}`}
      value={current(save, task, field)}
      options={options}
      onSave={(value) => save.mutate({ [field]: value })}
    />
  );
}

/** The value being saved, or the saved one. A failure returns to the latter. */
function current<Field extends ChoiceField | 'dueDate'>(
  save: ReturnType<typeof useUpdateTask>,
  task: Task,
  field: Field,
): Task[Field] {
  const pending = save.isPending ? save.variables[field] : undefined;
  return pending === undefined ? task[field] : (pending as Task[Field]);
}

const NONE = { value: null, label: EMPTY };

const toOptions = <Value extends string>(labels: Record<Value, string>) =>
  (Object.entries(labels) as [Value, string][]).map(([value, label]) => ({
    value,
    label,
  }));

/** Nothing can be added to an archived item, but a task already in one stays. */
const available = (items: (Project | Area)[], currentId: string | null) => [
  NONE,
  ...items
    .filter(({ id, archivedAt }) => archivedAt === null || id === currentId)
    .map(({ id, name }) => ({ value: id, label: name })),
];
