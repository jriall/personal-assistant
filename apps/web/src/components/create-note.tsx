'use client';

import type { Area, Project } from '@personal-assistant/api-client';
import { available, ifActive } from '@personal-assistant/shared';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
  FormProperties,
} from '@/components/create-dialog';
import { DescriptionField } from '@/components/description';
import { OptionSelect } from '@/components/option-select';
import { Input } from '@/components/ui/input';
import { useCreateNote } from '@/hooks/use-note-mutations';

type FormProps = {
  /** The project and area it starts in, unless they are archived. */
  projectId?: string | null;
  areaId?: string | null;
  projects: Project[];
  areas: Area[];
};

export const CreateNote = (props: FormProps) => (
  <CreateDialog title="New note" fillsPhone>
    {(close) => <NoteForm {...props} onCreated={close} />}
  </CreateDialog>
);

function NoteForm({
  projectId: initialProjectId = null,
  areaId: initialAreaId = null,
  projects,
  areas,
  onCreated,
}: FormProps & { onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState(
    ifActive(projects, initialProjectId),
  );
  const [ownAreaId, setOwnAreaId] = useState(ifActive(areas, initialAreaId));
  const create = useCreateNote();
  const project = projects.find(({ id }) => id === projectId);

  return (
    <CreateForm
      canSubmit={title.trim() !== '' && !create.isPending}
      onSubmit={() =>
        create.mutate(
          {
            title,
            description: description.trim() || null,
            projectId,
            // A note in a project takes the project's area.
            areaId: project ? null : ownAreaId,
          },
          { onSuccess: onCreated },
        )
      }
    >
      <FormField id="title" label="Title">
        <Input
          id="title"
          required
          autoComplete="off"
          maxLength={500}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </FormField>
      <DescriptionField value={description} onChange={setDescription} />
      <FormProperties>
        <div className="sm:grid sm:grid-cols-2 sm:gap-4">
          <FormField id="project" label="Project">
            <OptionSelect
              id="project"
              className="w-full"
              value={projectId}
              options={available(projects)}
              onChange={setProjectId}
            />
          </FormField>
          <FormField id="area" label="Area">
            <OptionSelect
              id="area"
              className="w-full"
              disabled={project !== undefined}
              value={project ? project.areaId : ownAreaId}
              options={available(areas, project?.areaId)}
              onChange={setOwnAreaId}
            />
          </FormField>
        </div>
      </FormProperties>
    </CreateForm>
  );
}
