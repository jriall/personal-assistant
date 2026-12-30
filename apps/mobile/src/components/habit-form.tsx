import {
  HABIT_REASON_MAX,
  HABIT_UNIT_MAX,
  habitPeriodOptions,
  NAME_MAX,
  previewHabit,
  readHabitInput,
  toHabitInput,
  type HabitInput,
  type Option,
} from '@personal-assistant/shared';
import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Keyboard } from 'react-native';
import { LeaveForm } from '@/components/leave-form';
import { OptionField } from '@/components/option-field';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { create } from '@/lib/habit-changes';

/** Adds a habit, then goes back. */
export function HabitForm() {
  const { mutate, isPending, isSuccess } = useItemChange();
  // The same each time it is sent, so that trying again cannot add two.
  const [id] = useState(() => randomUUID());
  const [initial] = useState(() => toHabitInput());
  const [input, setInput] = useState(initial);
  const values = readHabitInput(input);

  function submit() {
    if (!values) return;
    // It would cover a message about a failure.
    Keyboard.dismiss();
    mutate(create({ id, ...values }));
  }

  return (
    <>
      <HabitFields
        input={input}
        isNew
        note={previewHabit(input)}
        onChange={(changes) => setInput({ ...input, ...changes })}
      />
      <Button disabled={!values || isPending || isSuccess} onPress={submit}>
        <Text>{isPending ? 'Creating…' : 'Create'}</Text>
      </Button>
      <LeaveForm
        item="habit"
        hasText={JSON.stringify(input) !== JSON.stringify(initial)}
        isSaved={isSuccess}
      />
    </>
  );
}

const kinds: Option<'times' | 'amount'>[] = [
  { value: 'times', label: 'Times done' },
  { value: 'amount', label: 'An amount' },
];

const HabitFields = ({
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
    <TextField
      label="Name"
      autoFocus={isNew}
      maxLength={NAME_MAX}
      value={input.name}
      onChangeText={(name) => onChange({ name })}
    />
    {isNew && (
      <OptionField
        label="What to count"
        isBoxed
        value={input.isAmount ? 'amount' : 'times'}
        options={kinds}
        onChange={(kind) => onChange({ isAmount: kind === 'amount' })}
      />
    )}
    <TextField
      label={input.isAmount ? 'Target' : 'Target (times)'}
      keyboardType={input.isAmount ? 'decimal-pad' : 'number-pad'}
      value={input.target}
      onChangeText={(target) => onChange({ target: withPoint(target) })}
    />
    {input.isAmount && (
      <TextField
        label="Unit"
        autoCapitalize="none"
        placeholder="minutes"
        maxLength={HABIT_UNIT_MAX}
        value={input.unit}
        onChangeText={(unit) => onChange({ unit })}
      />
    )}
    <OptionField
      label="How often"
      isBoxed
      value={input.period}
      options={habitPeriodOptions}
      onChange={(period) => onChange({ period })}
    />
    {input.isAmount && (
      <TextField
        label="Each press adds"
        keyboardType="decimal-pad"
        value={input.step}
        onChangeText={(step) => onChange({ step: withPoint(step) })}
      />
    )}
    <TextField
      label="Why it matters (optional)"
      maxLength={HABIT_REASON_MAX}
      value={input.reason}
      onChangeText={(reason) => onChange({ reason })}
    />
    <Text
      accessibilityLiveRegion="polite"
      className="text-sm text-muted-foreground"
    >
      {note}
    </Text>
  </>
);

/** Some keyboards only have a comma. */
const withPoint = (typed: string) => typed.replace(',', '.');
