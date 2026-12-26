'use client';

import type { Area } from '@personal-assistant/api-client';
import { available, ifActive } from '@personal-assistant/shared';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';
import { Input } from '@/components/ui/input';
import { useCreateProject } from '@/hooks/use-project-mutations';

type FormProps = {
  areas: Area[];
  /** The area it starts in, unless that is archived. */
  areaId: string | null;
};

export const CreateProject = (props: FormProps) => (
  <CreateDialog title="New project">
    {(close) => <ProjectForm {...props} onCreated={close} />}
  </CreateDialog>
);

function ProjectForm({
  areas,
  areaId: initialAreaId,
  onCreated,
}: FormProps & { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [areaId, setAreaId] = useState(ifActive(areas, initialAreaId));
  const create = useCreateProject();
  return (
    <CreateForm
      canSubmit={name.trim() !== '' && !create.isPending}
      onSubmit={() => create.mutate({ name, areaId }, { onSuccess: onCreated })}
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
      <FormField id="area" label="Area">
        <OptionSelect
          id="area"
          className="w-full"
          value={areaId}
          options={available(areas)}
          onChange={setAreaId}
        />
      </FormField>
    </CreateForm>
  );
}
