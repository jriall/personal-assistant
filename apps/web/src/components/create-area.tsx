'use client';

import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { DescriptionField } from '@/components/description';
import { Input } from '@/components/ui/input';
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
      <DescriptionField value={description} onChange={setDescription} />
    </CreateForm>
  );
}
