'use client';

import type { Task } from '@personal-assistant/api-client';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateTask } from '@/hooks/use-task-mutations';
import { actionLabels } from '@/lib/tasks';

export function AddTask({ action }: { action: Task['action'] }) {
  const [title, setTitle] = useState('');
  const add = useCreateTask();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || add.isPending) return;
    add.mutate({ title, action }, { onSuccess: () => setTitle('') });
  }

  return (
    <form onSubmit={submit} className="flex max-w-xl gap-2">
      <Input
        aria-label="New task"
        placeholder={`Add a task to ${actionLabels[action]}`}
        autoComplete="off"
        maxLength={500}
        // Keeps focus while saving, ready for the next task.
        readOnly={add.isPending}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <Button type="submit" disabled={!title.trim() || add.isPending}>
        Add
      </Button>
    </form>
  );
}
