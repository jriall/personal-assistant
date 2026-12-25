'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ErrorAlert } from '@/components/error-alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createTask } from '@/lib/api';

export function AddTask() {
  const [title, setTitle] = useState('');
  const queryClient = useQueryClient();
  const add = useMutation({
    mutationFn: createTask,
    onSuccess: () => {
      setTitle('');
      return queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (title.trim() && !add.isPending) add.mutate(title);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          aria-label="New task"
          placeholder="Add a task"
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
      </div>
      <ErrorAlert title="Could not add the task" error={add.error} />
    </form>
  );
}
