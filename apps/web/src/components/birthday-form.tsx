'use client';

import type { Birthday } from '@personal-assistant/api-client';
import {
  EMPTY,
  monthOptions,
  NAME_MAX,
  NONE,
  readBirthdayInput,
  toBirthdayInput,
} from '@personal-assistant/shared';
import { PencilIcon } from 'lucide-react';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  useCreateBirthday,
  useUpdateBirthday,
} from '@/hooks/use-birthday-mutations';

type Values = Pick<Birthday, 'name' | 'day' | 'month' | 'year'>;

export const CreateBirthday = () => (
  <CreateDialog title="New birthday">
    {(close) => <CreateBirthdayForm onCreated={close} />}
  </CreateDialog>
);

function CreateBirthdayForm({ onCreated }: { onCreated: () => void }) {
  const create = useCreateBirthday();
  return (
    <BirthdayForm
      submitLabel="Create"
      isPending={create.isPending}
      onSubmit={(values) => create.mutate(values, { onSuccess: onCreated })}
    />
  );
}

/** A button that opens the same form for a saved birthday. */
export function EditBirthday({ birthday }: { birthday: Birthday }) {
  const [open, setOpen] = useState(false);
  const update = useUpdateBirthday(birthday);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            aria-label={`Edit ${birthday.name}`}
            title="Edit"
          />
        }
      >
        <PencilIcon />
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit birthday</DialogTitle>
        </DialogHeader>
        <BirthdayForm
          saved={birthday}
          submitLabel="Save"
          isPending={update.isPending}
          onSubmit={(values) =>
            update.mutate(values, { onSuccess: () => setOpen(false) })
          }
        />
      </DialogContent>
    </Dialog>
  );
}

function BirthdayForm({
  saved,
  submitLabel,
  isPending,
  onSubmit,
}: {
  saved?: Values;
  submitLabel: string;
  isPending: boolean;
  onSubmit: (values: Values) => void;
}) {
  const [input, setInput] = useState(() => toBirthdayInput(saved));
  const change = (changes: Partial<typeof input>) =>
    setInput({ ...input, ...changes });
  const values = readBirthdayInput(input);
  return (
    <CreateForm
      submitLabel={submitLabel}
      canSubmit={values !== undefined && !isPending}
      onSubmit={() => values && onSubmit(values)}
    >
      <FormField id="name" label="Name">
        <Input
          id="name"
          required
          autoComplete="off"
          maxLength={NAME_MAX}
          value={input.name}
          onChange={(event) => change({ name: event.target.value })}
        />
      </FormField>
      <div className="grid grid-cols-3 gap-4">
        <FormField id="day" label="Day">
          <Input
            id="day"
            required
            autoComplete="off"
            inputMode="numeric"
            maxLength={2}
            value={input.day}
            onChange={(event) => change({ day: event.target.value })}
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
            onChange={(month) => change({ month })}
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
            onChange={(event) => change({ year: event.target.value })}
          />
        </FormField>
      </div>
    </CreateForm>
  );
}
