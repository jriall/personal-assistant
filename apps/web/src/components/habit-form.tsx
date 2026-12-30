'use client';

import {
  HABIT_REASON_MAX,
  HABIT_UNIT_MAX,
  habitPeriodOptions,
  NAME_MAX,
  parseAmount,
  previewHabit,
  readHabitInput,
  toHabitInput,
  type HabitInput,
} from '@personal-assistant/shared';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { OptionSelect } from '@/components/option-select';
import { Segmented } from '@/components/segmented';
import { Input } from '@/components/ui/input';
import { useCreateHabit } from '@/hooks/use-habit-mutations';

export const CreateHabit = () => (
  <CreateDialog title="New habit">
    {(close) => <CreateHabitForm onCreated={close} />}
  </CreateDialog>
);

function CreateHabitForm({ onCreated }: { onCreated: () => void }) {
  // The same each time it is sent, so that trying again cannot add two.
  const [id] = useState(() => crypto.randomUUID());
  const [input, setInput] = useState(() => toHabitInput());
  const create = useCreateHabit();
  const values = readHabitInput(input);
  return (
    <CreateForm
      canSubmit={values !== undefined && !create.isPending}
      onSubmit={() =>
        values && create.mutate({ id, ...values }, { onSuccess: onCreated })
      }
    >
      <HabitFields
        input={input}
        isNew
        note={previewHabit(input)}
        onChange={(changes) => setInput({ ...input, ...changes })}
      />
    </CreateForm>
  );
}

const kinds = [
  { value: 'times' as const, label: 'Times done' },
  { value: 'amount' as const, label: 'An amount' },
];

export const HabitFields = ({
  input,
  isNew = false,
  note,
  onChange,
}: {
  input: HabitInput;
  /** What it counts cannot change later. */
  isNew?: boolean;
  /** What the choices mean. */
  note: string;
  onChange: (changes: Partial<HabitInput>) => void;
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
    {isNew && (
      <div className="flex flex-col gap-2">
        <span className="text-sm leading-none font-medium">What to count</span>
        <Segmented
          label="What to count"
          value={input.isAmount ? 'amount' : 'times'}
          options={kinds}
          onChange={(kind) => onChange({ isAmount: kind === 'amount' })}
        />
      </div>
    )}
    <FormField id="target" label="Target">
      <div className="flex items-center gap-2">
        <Input
          id="target"
          required
          autoComplete="off"
          inputMode="decimal"
          className="w-18"
          value={input.target}
          onChange={(event) => onChange({ target: event.target.value })}
        />
        {input.isAmount ? (
          <Input
            aria-label="Unit"
            required
            autoComplete="off"
            maxLength={HABIT_UNIT_MAX}
            placeholder="minutes"
            className="max-w-40 flex-1"
            value={input.unit}
            onChange={(event) => onChange({ unit: event.target.value })}
          />
        ) : (
          <span>{parseAmount(input.target) === 1 ? 'time' : 'times'}</span>
        )}
        <OptionSelect
          aria-label="How often"
          className="w-28"
          value={input.period}
          options={habitPeriodOptions}
          onChange={(period) => onChange({ period })}
        />
      </div>
    </FormField>
    {input.isAmount && (
      <FormField id="step" label="Each press adds">
        <div className="flex items-center gap-2">
          <Input
            id="step"
            required
            autoComplete="off"
            inputMode="decimal"
            className="w-20"
            value={input.step}
            onChange={(event) => onChange({ step: event.target.value })}
          />
          <span className="min-w-0 wrap-anywhere">{input.unit}</span>
        </div>
      </FormField>
    )}
    <FormField id="reason" label="Why it matters (optional)">
      <Input
        id="reason"
        autoComplete="off"
        maxLength={HABIT_REASON_MAX}
        value={input.reason}
        onChange={(event) => onChange({ reason: event.target.value })}
      />
    </FormField>
    <p role="status" className="text-sm text-muted-foreground">
      {note}
    </p>
  </>
);
