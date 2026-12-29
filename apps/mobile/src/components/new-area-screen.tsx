import { NAME_MAX } from '@personal-assistant/shared';
import { useState } from 'react';
import { Keyboard } from 'react-native';
import { FormScreen } from '@/components/form-screen';
import { LeaveForm } from '@/components/leave-form';
import { DescriptionField, TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { createArea } from '@/lib/api';

export function NewAreaScreen() {
  const { mutate, isPending, isSuccess } = useItemChange();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  function submit() {
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate({
      change: { verb: 'create', item: 'area' },
      run: () =>
        createArea({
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
      <Button
        disabled={name.trim() === '' || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
      <LeaveForm
        item="area"
        hasText={name.trim() !== '' || description.trim() !== ''}
        isSaved={isSuccess}
      />
    </FormScreen>
  );
}
