'use client';

import type { Birthday } from '@personal-assistant/api-client';
import {
  EMPTY,
  formatBirthday,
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
import { valueButton } from '@/components/editable-cells';
import { OptionSelect } from '@/components/option-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  useCreateBirthday,
  useUpdateBirthday,
} from '@/hooks/use-birthday-mutations';
import { cn } from '@/lib/utils';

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
 * Changes the date of a saved birthday. Its parts are saved together, because
 * the date on the way from 31 January to 28 February does not exist.
 */
export function BirthDateCell({ birthday }: { birthday: Birthday }) {
  const [open, setOpen] = useState(false);
  const date = formatBirthday(birthday);
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        aria-label={`Birthday: ${date}`}
        className={cn(valueButton, 'whitespace-nowrap')}
      >
        {date}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label="Birthday"
        className="w-80"
        sticky
      >
        <BirthDateForm birthday={birthday} onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

/** Starts afresh each time the pop-up opens, because closing it removes this. */
function BirthDateForm({
  birthday,
  onClose,
}: {
  birthday: Birthday;
  onClose: () => void;
}) {
  const [initial] = useState(() => toBirthdayInput(birthday));
  const [input, setInput] = useState(initial);
  const update = useUpdateBirthday(birthday, 'date');
  const values = readBirthdayInput(input);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!values || update.isPending) return;
    if (JSON.stringify(input) === JSON.stringify(initial)) {
      onClose();
      return;
    }
    const { day, month, year } = values;
    update.mutate({ day, month, year }, { onSuccess: onClose });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <BirthDateFields
        className="grid-cols-[3.5rem_1fr_6rem] gap-3"
        input={input}
        onChange={(changes) => setInput({ ...input, ...changes })}
      />
      <Button
        type="submit"
        className="self-end"
        disabled={!values || update.isPending}
      >
        Save
      </Button>
    </form>
  );
}

type FieldsProps = {
  input: BirthdayInput;
  onChange: (changes: Partial<BirthdayInput>) => void;
};

const BirthdayFields = ({ input, onChange }: FieldsProps) => (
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
    <BirthDateFields
      className="grid-cols-3 gap-4 max-sm:grid-cols-[3.5rem_1fr_6rem] max-sm:gap-3"
      input={input}
      onChange={onChange}
    />
  </>
);

const BirthDateFields = ({
  input,
  onChange,
  className,
}: FieldsProps & { className: string }) => (
  <div className={cn('grid', className)}>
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
        options={input.month === null ? [NONE, ...monthOptions] : monthOptions}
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
);
