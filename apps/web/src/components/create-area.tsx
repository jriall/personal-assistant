'use client';

import { DESCRIPTION_MAX } from '@personal-assistant/shared';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCreateArea } from '@/hooks/use-area-mutations';

export const CreateArea = () => (
  <CreateDialog title="New area">
    {(close) => <AreaForm onCreated={close} />}
  </CreateDialog>
);

function AreaForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const create = useCreateArea();
  return (
    <CreateForm
      canSubmit={name.trim() !== '' && !create.isPending}
      onSubmit={() =>
        create.mutate(
          { name, description: description.trim() || null },
          { onSuccess: onCreated },
        )
      }
    >
      <FormField id="name" label="Name">
        <Input
          id="name"
          required
          autoComplete="off"
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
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
    </CreateForm>
  );
}
