'use client';

import type { Birthday } from '@personal-assistant/api-client';
import {
  EMPTY,
  monthOptions,
  NAME_MAX,
  NONE,
  readBirthdayInput,
  toBirthdayInput,
  type BirthdayInput,
} from '@personal-assistant/shared';
import { useState, type FormEvent } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useCreateBirthday,
  useUpdateBirthday,
} from '@/hooks/use-birthday-mutations';

export const CreateBirthday = () => (
  <CreateDialog title="New birthday">
    {(close) => <CreateBirthdayForm onCreated={close} />}
  </CreateDialog>
);

function CreateBirthdayForm({ onCreated }: { onCreated: () => void }) {
  const [input, setInput] = useState(() => toBirthdayInput());
  const create = useCreateBirthday();
  const values = readBirthdayInput(input);
  return (
    <CreateForm
      canSubmit={values !== undefined && !create.isPending}
      onSubmit={() => values && create.mutate(values, { onSuccess: onCreated })}
    >
      <BirthdayFields
        input={input}
        onChange={(changes) => setInput({ ...input, ...changes })}
      />
    </CreateForm>
  );
}

/**
 * Changes a saved birthday. Saved with a button, unlike other items, because
 * the date on the way from 31 January to 28 February does not exist.
 */
export function EditBirthdayForm({ birthday }: { birthday: Birthday }) {
  // Only what has been edited, so that the rest stays up to date.
  const [edits, setEdits] = useState<Partial<BirthdayInput>>({});
  const update = useUpdateBirthday(birthday);
  const saved = toBirthdayInput(birthday);
  const input = { ...saved, ...edits };
  const values = readBirthdayInput(input);
  const isChanged = JSON.stringify(input) !== JSON.stringify(saved);
  const canSave = isChanged && values !== undefined && !update.isPending;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (canSave) update.mutate(values, { onSuccess: () => setEdits({}) });
  }

  return (
    <form onSubmit={submit} className="flex max-w-2xl flex-col gap-4">
      <BirthdayFields
        input={input}
        onChange={(changes) => setEdits({ ...edits, ...changes })}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={!canSave}>
          Save
        </Button>
        {isChanged && (
          <Button type="button" variant="ghost" onClick={() => setEdits({})}>
            Discard changes
          </Button>
        )}
      </div>
    </form>
  );
}

const BirthdayFields = ({
  input,
  onChange,
}: {
  input: BirthdayInput;
  onChange: (changes: Partial<BirthdayInput>) => void;
}) => (
  <>
    <FormField id="name" label="Name">
      <Input
        id="name"
        required
        autoComplete="off"
        maxLength={NAME_MAX}
        value={input.name}
        onChange={(event) => onChange({ name: event.target.value })}
      />
    </FormField>
    {/* On a phone, the month needs more room than the numbers. */}
    <div className="grid grid-cols-3 gap-4 max-sm:grid-cols-[3.5rem_1fr_6rem] max-sm:gap-3">
      <FormField id="day" label="Day">
        <Input
          id="day"
          required
          autoComplete="off"
          inputMode="numeric"
          maxLength={2}
          value={input.day}
          onChange={(event) => onChange({ day: event.target.value })}
        />
      </FormField>
      <FormField id="month" label="Month">
        <OptionSelect<number | null>
          id="month"
          className="w-full"
          value={input.month}
          // There is no way back to no month once one is chosen.
          options={
            input.month === null ? [NONE, ...monthOptions] : monthOptions
          }
          onChange={(month) => onChange({ month })}
        />
      </FormField>
      <FormField id="year" label="Year (optional)">
        <Input
          id="year"
          autoComplete="off"
          inputMode="numeric"
          maxLength={4}
          placeholder={EMPTY}
          value={input.year}
          onChange={(event) => onChange({ year: event.target.value })}
        />
      </FormField>
    </div>
  </>
);
