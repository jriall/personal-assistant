'use client';

import type { Task } from '@personal-assistant/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArchiveIcon } from 'lucide-react';
import { useRef } from 'react';
import { EditTask } from '@/components/edit-task';
import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';
import { archiveTask } from '@/lib/api';

export function TaskList({ tasks, empty }: { tasks: Task[]; empty: string }) {
  const container = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const archive = useMutation({
    mutationFn: (task: Task) => archiveTask(task.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      // The button that had focus is gone, so keep keyboard users in the list.
      container.current?.focus();
    },
  });

  return (
    <div
      ref={container}
      tabIndex={-1}
      className="flex flex-col gap-3 outline-none"
    >
      <p role="status" className="sr-only">
        {archive.isSuccess && `Archived ${archive.variables.title}`}
      </p>
      <ErrorAlert title="Could not archive the task" error={archive.error} />
      {tasks.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-start gap-2 p-3">
              <div className="min-w-0 flex-1 py-1">
                <p className="font-medium wrap-anywhere">{task.title}</p>
                {task.description && (
                  <p className="mt-1 whitespace-pre-wrap text-muted-foreground wrap-anywhere">
                    {task.description}
                  </p>
                )}
              </div>
              <EditTask task={task} />
              {task.archivedAt === null && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Archive ${task.title}`}
                  title="Archive"
                  disabled={archive.isPending}
                  onClick={() => archive.mutate(task)}
                >
                  <ArchiveIcon />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
