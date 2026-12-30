import type { Habit } from '@personal-assistant/api-client';
import {
  changedHabitParts,
  HABIT_REASON_MAX,
  HABIT_UNIT_MAX,
  habitPeriodOptions,
  NAME_MAX,
  previewHabit,
  previewHabitChange,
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
import { create, update } from '@/lib/habit-changes';

/**
 * Adds a habit, or changes a saved one, then goes back. What a saved one counts
 * stays the same, because past days would lose their meaning.
 */
export function HabitForm({ saved }: { saved?: Habit }) {
  const { mutate, isPending, isSuccess } = useItemChange();
  // The same each time it is sent, so that trying again cannot add two.
  const [id] = useState(() => randomUUID());
  const [initial] = useState(() => toHabitInput(saved));
  const [input, setInput] = useState(initial);
  const values = readHabitInput(input);
  const changes = saved && changedHabitParts(saved, input);
  const isChanged = saved
    ? // Text that cannot be saved yet would still be lost.
      !changes || Object.keys(changes).length > 0
    : JSON.stringify(input) !== JSON.stringify(initial);

  function submit() {
    if (!values) return;
    // It would cover a message about a failure.
    Keyboard.dismiss();
    if (saved) {
      if (changes) mutate(update(saved.id, changes));
    } else mutate(create({ id, ...values }));
  }

  const [label, pendingLabel] = saved
    ? ['Save', 'Saving…']
    : ['Create', 'Creating…'];
  return (
    <>
      <HabitFields
        input={input}
        isNew={!saved}
        note={saved ? previewHabitChange(saved, input) : previewHabit(input)}
        onChange={(edits) => setInput({ ...input, ...edits })}
      />
      <Button
        disabled={!values || !isChanged || isPending || isSuccess}
        onPress={submit}
      >
        <Text>{isPending ? pendingLabel : label}</Text>
      </Button>
      <LeaveForm
        item="habit"
        hasText={isChanged}
        isSaved={isSuccess}
        isNew={!saved}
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
  isNew,
  note,
  onChange,
}: {
  input: HabitInput;
  /** What it counts cannot change later. */
  isNew: boolean;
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
