import type { Birthday } from '@personal-assistant/api-client';
import {
  monthOptions,
  NAME_MAX,
  NONE,
  readBirthdayInput,
  toBirthdayInput,
} from '@personal-assistant/shared';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { LeaveForm } from '@/components/leave-form';
import { OptionField } from '@/components/option-field';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { createBirthday, updateBirthday } from '@/lib/api';

/**
 * Adds a birthday, or changes a saved one, then goes back. Unlike the text of
 * other items, it does not save by itself, because the date on the way from
 * 31 January to 28 February does not exist.
 */
export function BirthdayForm({
  saved,
  editable = true,
}: {
  saved?: Birthday;
  editable?: boolean;
}) {
  const { mutate, isPending, isSuccess } = useItemChange();
  const [initial] = useState(() => toBirthdayInput(saved));
  const [input, setInput] = useState(initial);
  const change = (changes: Partial<typeof input>) =>
    setInput({ ...input, ...changes });
  const values = readBirthdayInput(input);
  const isChanged = JSON.stringify(input) !== JSON.stringify(initial);

  function submit() {
    if (!values) return;
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate(
      saved
        ? {
            change: { verb: 'update', item: 'birthday' },
            run: () => updateBirthday(saved.id, values),
          }
        : {
            change: { verb: 'create', item: 'birthday' },
            run: () => createBirthday(values),
          },
    );
  }

  const [label, pendingLabel] = saved
    ? ['Save', 'Saving…']
    : ['Create', 'Creating…'];
  return (
    <>
      <TextField
        label="Name"
        autoFocus={!saved}
        autoCapitalize="words"
        editable={editable}
        maxLength={NAME_MAX}
        value={input.name}
        onChangeText={(name) => change({ name })}
      />
      <TextField
        label="Day"
        keyboardType="number-pad"
        editable={editable}
        maxLength={2}
        value={input.day}
        onChangeText={(day) => change({ day })}
      />
      <View>
        <OptionField<number | null>
          label="Month"
          value={input.month}
          // There is no way back to no month once one is chosen.
          options={
            input.month === null ? [NONE, ...monthOptions] : monthOptions
          }
          disabled={!editable}
          onChange={(month) => change({ month })}
        />
      </View>
      <TextField
        label="Year (optional)"
        keyboardType="number-pad"
        editable={editable}
        maxLength={4}
        value={input.year}
        onChangeText={(year) => change({ year })}
      />
      <Button
        disabled={!editable || !values || !isChanged || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? pendingLabel : label}</Text>
      </Button>
      <LeaveForm
        item="birthday"
        hasText={isChanged}
        isSaved={isSuccess}
        isNew={!saved}
      />
    </>
  );
}
