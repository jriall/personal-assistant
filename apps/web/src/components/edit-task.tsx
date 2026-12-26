'use client';

import type { Task } from '@personal-assistant/api-client';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateTask } from '@/hooks/use-task-mutations';

/** The contents of the pop-up that opens a task. */
export function EditTask({
  task,
  onSaved,
}: {
  task: Task;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const save = useUpdateTask(task);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || save.isPending) return;
    save.mutate(
      { title, description: description.trim() || null },
      { onSuccess: onSaved },
    );
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Edit task</DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            autoComplete="off"
            maxLength={500}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            maxLength={10_000}
            className="max-h-60"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <DialogFooter>
          <Button type="submit" disabled={!title.trim() || save.isPending}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
