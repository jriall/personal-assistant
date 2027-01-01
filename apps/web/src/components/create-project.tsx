'use client';

import type { Area, Project } from '@personal-assistant/api-client';
import {
  available,
  ifActive,
  projectStatusOptions,
} from '@personal-assistant/shared';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
  FormProperties,
} from '@/components/create-dialog';
import { DescriptionField } from '@/components/description';
import { FormDatePicker } from '@/components/date-picker';
import { OptionSelect } from '@/components/option-select';
import { Input } from '@/components/ui/input';
import { useCreateProject } from '@/hooks/use-project-mutations';

type FormProps = {
  areas: Area[];
  /** The area it starts in, unless that is archived. */
  areaId: string | null;
  status?: Project['status'];
};

export const CreateProject = (props: FormProps) => (
  <CreateDialog title="New project" fillsPhone>
    {(close) => <ProjectForm {...props} onCreated={close} />}
  </CreateDialog>
);

function ProjectForm({
  areas,
  areaId: initialAreaId,
  status: initialStatus = 'not_started',
  onCreated,
}: FormProps & { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [areaId, setAreaId] = useState(ifActive(areas, initialAreaId));
  const create = useCreateProject();
  return (
    <CreateForm
      canSubmit={name.trim() !== '' && !create.isPending}
      onSubmit={() =>
        create.mutate(
          {
            name,
            description: description.trim() || null,
            status,
            dueDate,
            areaId,
          },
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
      <FormProperties>
        <div className="sm:grid sm:grid-cols-2 sm:gap-4">
          <FormField id="status" label="Status">
            <OptionSelect
              id="status"
              className="w-full"
              value={status}
              options={projectStatusOptions}
              onChange={setStatus}
            />
          </FormField>
          <FormField id="due-date" label="Due date">
            <FormDatePicker
              id="due-date"
              label="Due date"
              value={dueDate}
              onChange={setDueDate}
            />
          </FormField>
        </div>
        <FormField id="area" label="Area">
          <OptionSelect
            id="area"
            className="w-full"
            value={areaId}
            options={available(areas)}
            onChange={setAreaId}
          />
        </FormField>
      </FormProperties>
    </CreateForm>
  );
}
