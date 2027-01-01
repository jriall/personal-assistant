import type { Area, Project } from '@personal-assistant/api-client';
import { TITLE_MAX, ifActive } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { CompactFields } from '@/components/field';
import { FormScreen } from '@/components/form-screen';
import { LeaveForm } from '@/components/leave-form';
import { LoadError } from '@/components/load-error';
import { PlaceFields, type Place } from '@/components/place-fields';
import { DescriptionField, TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { areasQuery, projectsQuery } from '@/lib/api';
import { create } from '@/lib/note-changes';

export function NewNoteScreen() {
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const error = projects.error ?? areas.error;
  if (projects.data && areas.data) {
    return <NoteForm projects={projects.data} areas={areas.data} />;
  }
  return error ? (
    <LoadError
      title="Could not load your projects and areas"
      error={error}
      isRetrying={projects.isFetching || areas.isFetching}
      onRetry={() => {
        void projects.refetch();
        void areas.refetch();
      }}
    />
  ) : (
    <View className="flex-1 bg-background" />
  );
}

function NoteForm({ projects, areas }: { projects: Project[]; areas: Area[] }) {
  const params = useLocalSearchParams<{
    projectId?: string;
    areaId?: string;
  }>();
  const { mutate, isPending, isSuccess } = useItemChange();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<Place>({
    projectId: ifActive(projects, params.projectId ?? null),
    areaId: ifActive(areas, params.areaId ?? null),
  });

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate(
      create({
        ...fields,
        title,
        description: description.trim() ? description : null,
        areaId: fields.projectId ? null : fields.areaId,
      }),
    );
  }

  return (
    <FormScreen>
      <TextField
        label="Title"
        autoFocus
        maxLength={TITLE_MAX}
        value={title}
        onChangeText={setTitle}
      />
      <DescriptionField onChange={setDescription} />
      <CompactFields>
        <PlaceFields
          values={fields}
          projects={projects}
          areas={areas}
          onChange={(changes) => setFields({ ...fields, ...changes })}
        />
      </CompactFields>
      <Button
        disabled={title.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
      <LeaveForm
        item="note"
        hasText={title.trim() !== '' || description.trim() !== ''}
        isSaved={isSuccess}
      />
    </FormScreen>
  );
}
