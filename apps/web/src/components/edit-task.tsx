'use client';

import type { Task } from '@personal-assistant/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { PencilIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ErrorAlert } from '@/components/error-alert';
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
import { updateTask } from '@/lib/api';

export function EditTask({ task }: { task: Task }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Edit ${task.title}`}
            title="Edit"
          />
        }
      >
        <PencilIcon />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit task</DialogTitle>
        </DialogHeader>
        <EditForm task={task} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditForm({ task, onSaved }: { task: Task; onSaved: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () =>
      updateTask(task.id, { title, description: description.trim() || null }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      onSaved();
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (title.trim() && !save.isPending) save.mutate();
  }

  return (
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
      <ErrorAlert title="Could not save the task" error={save.error} />
      <DialogFooter>
        <Button type="submit" disabled={!title.trim() || save.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
