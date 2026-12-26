'use client';

import type { Area, Project, Task } from '@personal-assistant/api-client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type MouseEvent } from 'react';
import {
  ActionCell,
  ArchiveButton,
  AreaCell,
  DueDateCell,
  PriorityCell,
  ProjectCell,
  StatusCell,
  TitleCell,
} from '@/components/task-cells';
import { buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

type Lists = { projects: Project[]; areas: Area[] };

export function TaskTable({
  tasks,
  empty,
  ...lists
}: Lists & { tasks: Task[]; empty: string }) {
  const container = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<Element>(null);

  // A change can move the task being edited to another tab. Keep keyboard users
  // in the list instead of sending them back to the top of the page.
  useEffect(() => {
    const wasRemoved = lastFocused.current?.isConnected === false;
    if (wasRemoved && document.activeElement === document.body) {
      container.current?.focus({ preventScroll: true });
    }
  }, [tasks]);

  return (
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
              <TaskRow key={task.id} task={task} {...lists} />
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

function TaskRow({ task, projects, areas }: Lists & { task: Task }) {
  const router = useRouter();
  const wasEditing = useRef(false);
  const address = `/tasks/${task.id}`;

  function openFromWhiteSpace({ target, currentTarget }: MouseEvent) {
    // React also reports clicks in this row's dropdowns, which are elsewhere on
    // the page.
    const isInRow = target instanceof Element && currentTarget.contains(target);
    if (!isInRow || target.closest('button, input, a')) return;
    // Clicking away from a field only finishes editing it.
    if (!wasEditing.current) router.push(address);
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
        <StatusCell task={task} />
      </TableCell>
      <TableCell>
        <PriorityCell task={task} />
      </TableCell>
      <TableCell>
        <DueDateCell task={task} />
      </TableCell>
      <TableCell>
        <ProjectCell task={task} projects={projects} />
      </TableCell>
      <TableCell>
        <AreaCell task={task} areas={areas} />
      </TableCell>
      <TableCell>
        <ActionCell task={task} />
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-1">
          {/* White space cannot be reached by keyboard. */}
          <Link
            href={address}
            // One for every task would be a lot of requests.
            prefetch={false}
            aria-label={`Open ${task.title}`}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'sr-only focus:not-sr-only focus:px-2.5',
            )}
          >
            Open
          </Link>
          <ArchiveButton task={task} isIcon />
        </div>
      </TableCell>
    </TableRow>
  );
}
