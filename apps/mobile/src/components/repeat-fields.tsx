import type { PreviewDates, Schedule } from '@personal-assistant/api-client';
import {
  changeOften,
  describeDates,
  describeSchedule,
  EVERY_INVALID,
  FIRST_DATE_NEEDED,
  newRepeat,
  NO_REPEAT,
  oftenOptions,
  parseEvery,
  previewedSchedule,
  repeatFromOptions,
  unitOptions,
  type RepeatDraft,
} from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { DateField } from '@/components/date-field';
import { OptionField } from '@/components/option-field';
import { TextField } from '@/components/text-field';
import { Text } from '@/components/ui/text';
import { previewQuery } from '@/lib/api';

/** Chooses how often something repeats, or that it does not. */
export const RepeatField = ({
  value,
  startsOn,
  onChange,
}: {
  value: RepeatDraft | null;
  /** The first date to begin with. */
  startsOn: string | null;
  onChange: (value: RepeatDraft | null) => void;
}) => (
  <OptionField
    label="Repeat"
    value={value?.often ?? null}
    options={[NO_REPEAT, ...oftenOptions]}
    onChange={(often) =>
      onChange(
        often &&
          (value ? changeOften(value, often) : newRepeat(often, startsOn)),
      )
    }
  />
);

/** How often something repeats, when it always does. */
export const OftenField = ({
  value,
  onChange,
}: {
  value: RepeatDraft;
  onChange: (value: RepeatDraft) => void;
}) => (
  <OptionField
    label="Repeat"
    value={value.often}
    options={oftenOptions}
    onChange={(often) => onChange(changeOften(value, often))}
  />
);

/** The rest of a schedule. */
export function RepeatFields({
  value,
  showsMissing,
  onChange,
}: {
  value: RepeatDraft;
  /** Whether to say that the first date is missing. */
  showsMissing: boolean;
  onChange: (value: RepeatDraft) => void;
}) {
  const isEveryWrong =
    value.every !== '' && parseEvery(value.every) === undefined;
  return (
    <>
      {value.often === 'custom' && (
        <>
          <View className="gap-2 py-3">
            <TextField
              label="Every"
              keyboardType="number-pad"
              maxLength={3}
              value={value.every}
              onChangeText={(every) => onChange({ ...value, every })}
            />
            {isEveryWrong && (
              <Text role="alert" className="text-sm text-destructive">
                {EVERY_INVALID}
              </Text>
            )}
          </View>
          <OptionField
            label="Unit"
            value={value.unit}
            options={unitOptions}
            onChange={(unit) => onChange({ ...value, unit })}
          />
        </>
      )}
      <OptionField
        label="Next one is due"
        value={value.repeatFrom}
        options={repeatFromOptions}
        onChange={(repeatFrom) => onChange({ ...value, repeatFrom })}
      />
      <DateField
        label="First due date"
        value={value.startsOn}
        error={
          showsMissing && value.startsOn === null
            ? FIRST_DATE_NEEDED
            : undefined
        }
        onChange={(startsOn) => onChange({ ...value, startsOn })}
      />
    </>
  );
}

/** The schedule in words, with the next dates that the API gives for it. */
export function RepeatPreview({
  schedule,
  query,
}: {
  schedule: Schedule;
  /** What to ask the API, which can be a change to an existing one. */
  query: PreviewDates;
}) {
  const dates = useQuery(previewQuery(query));
  return (
    <Text
      accessibilityLiveRegion="polite"
      className="text-sm text-muted-foreground"
    >
      {describeSchedule(previewedSchedule(schedule, query, dates.data))}.{' '}
      {dates.data
        ? `${describeDates(dates.data)}.`
        : dates.error
          ? 'Could not load the next dates.'
          : // The dates before a change would not match the new words.
            'Next: …'}
    </Text>
  );
}
