import type { Area } from '@personal-assistant/api-client';
import { available, ifActive, NAME_MAX } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { FormScreen } from '@/components/form-screen';
import { LoadError } from '@/components/load-error';
import { OptionField } from '@/components/option-field';
import { NewDescriptionField, TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { useLeaveForm } from '@/hooks/use-leave-form';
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
  const params = useLocalSearchParams<{ areaId?: string }>();
  const { mutate, isPending, isSuccess } = useItemChange();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [areaId, setAreaId] = useState(ifActive(areas, params.areaId ?? null));
  useLeaveForm({
    item: 'project',
    hasText: name.trim() !== '' || description.trim() !== '',
    isCreated: isSuccess,
  });

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate({
      change: { verb: 'create', item: 'project' },
      run: () =>
        createProject({
          name,
          description: description.trim() ? description : null,
          areaId,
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
      <NewDescriptionField value={description} onChangeText={setDescription} />
      <OptionField
        label="Area"
        value={areaId}
        options={available(areas, areaId)}
        onChange={setAreaId}
      />
      <Button
        disabled={name.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
    </FormScreen>
  );
}
