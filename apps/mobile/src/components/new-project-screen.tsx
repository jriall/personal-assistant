import type { Area } from '@personal-assistant/api-client';
import {
  findFilter,
  ifActive,
  NAME_MAX,
  projectStatusFilters,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { CompactFields } from '@/components/field';
import { FormScreen } from '@/components/form-screen';
import { LeaveForm } from '@/components/leave-form';
import { LoadError } from '@/components/load-error';
import {
  ProjectFields,
  type ProjectFieldValues,
} from '@/components/project-fields';
import { DescriptionField, TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { areasQuery, createProject } from '@/lib/api';

export function NewProjectScreen() {
  const areas = useQuery(areasQuery);
  if (areas.data) return <ProjectForm areas={areas.data} />;
  return areas.error ? (
    <LoadError
      title="Could not load your areas"
      error={areas.error}
      isRetrying={areas.isFetching}
      onRetry={() => void areas.refetch()}
    />
  ) : (
    <View className="flex-1 bg-background" />
  );
}

function ProjectForm({ areas }: { areas: Area[] }) {
  const params = useLocalSearchParams<{ areaId?: string; status?: string }>();
  const { mutate, isPending, isSuccess } = useItemChange();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<ProjectFieldValues>({
    status:
      findFilter(projectStatusFilters, params.status ?? null) ?? 'not_started',
    dueDate: null,
    areaId: ifActive(areas, params.areaId ?? null),
  });

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate({
      change: { verb: 'create', item: 'project' },
      run: () =>
        createProject({
          ...fields,
          name,
          description: description.trim() ? description : null,
        }),
    });
  }

  return (
    <FormScreen>
      <TextField
        autoFocus
        label="Name"
        maxLength={NAME_MAX}
        value={name}
        onChangeText={setName}
      />
      <DescriptionField onChange={setDescription} />
      <CompactFields>
        <ProjectFields
          values={fields}
          areas={areas}
          onChange={(changes) => setFields({ ...fields, ...changes })}
        />
      </CompactFields>
      <Button
        disabled={name.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
      <LeaveForm
        item="project"
        hasText={name.trim() !== '' || description.trim() !== ''}
        isSaved={isSuccess}
      />
    </FormScreen>
  );
}
