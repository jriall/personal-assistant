'use client';

import type { Birthday } from '@personal-assistant/api-client';
import { EMPTY, NAME_MAX, NONE } from '@personal-assistant/shared';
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
import { monthOptions, parseTypedNumber } from '@/lib/birthdays';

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

/** The API checks that the date exists, and explains when it does not. */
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
  const [name, setName] = useState(saved?.name ?? '');
  const [dayText, setDayText] = useState(saved ? String(saved.day) : '');
  const [month, setMonth] = useState(saved?.month ?? null);
  const [yearText, setYearText] = useState(String(saved?.year ?? ''));
  const day = parseTypedNumber(dayText);
  const year = parseTypedNumber(yearText);

  // Undefined until everything that is needed has been filled in.
  const values =
    name.trim() && day && month && year !== undefined
      ? { name, day, month, year }
      : undefined;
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
          value={name}
          onChange={(event) => setName(event.target.value)}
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
            aria-invalid={day === undefined}
            value={dayText}
            onChange={(event) => setDayText(event.target.value)}
          />
        </FormField>
        <FormField id="month" label="Month">
          <OptionSelect<number | null>
            id="month"
            className="w-full"
            value={month}
            // There is no way back to no month once one is chosen.
            options={month === null ? [NONE, ...monthOptions] : monthOptions}
            onChange={setMonth}
          />
        </FormField>
        <FormField id="year" label="Year (optional)">
          <Input
            id="year"
            autoComplete="off"
            inputMode="numeric"
            maxLength={4}
            placeholder={EMPTY}
            aria-invalid={year === undefined}
            value={yearText}
            onChange={(event) => setYearText(event.target.value)}
          />
        </FormField>
      </div>
    </CreateForm>
  );
}
