'use client';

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
import type { Ref } from 'react';
import { FormField } from '@/components/create-dialog';
import { FormDatePicker } from '@/components/date-picker';
import { OptionSelect } from '@/components/option-select';
import { Input } from '@/components/ui/input';
import { previewDates } from '@/lib/api';

/** Chooses how often something repeats, or that it does not. */
export function RepeatSelect({
  value,
  startsOn,
  onChange,
}: {
  value: RepeatDraft | null;
  /** The first date to begin with. */
  startsOn: string | null;
  onChange: (value: RepeatDraft | null) => void;
}) {
  return (
    <FormField id="repeat" label="Repeat">
      <OptionSelect
        id="repeat"
        className="w-full"
        value={value?.often ?? null}
        options={[NO_REPEAT, ...oftenOptions]}
        onChange={(often) =>
          onChange(
            often &&
              (value ? changeOften(value, often) : newRepeat(often, startsOn)),
          )
        }
      />
    </FormField>
  );
}

/** How often something repeats, when it always does. */
export const OftenSelect = ({
  value,
  onChange,
}: {
  value: RepeatDraft;
  onChange: (value: RepeatDraft) => void;
}) => (
  <FormField id="repeat" label="Repeat">
    <OptionSelect
      id="repeat"
      className="w-full"
      value={value.often}
      options={oftenOptions}
      onChange={(often) => onChange(changeOften(value, often))}
    />
  </FormField>
);

/** The rest of a schedule. Goes in a grid of two columns. */
export function RepeatFields({
  value,
  onChange,
  startsOnButton,
  showsMissing,
}: {
  value: RepeatDraft;
  onChange: (value: RepeatDraft) => void;
  startsOnButton?: Ref<HTMLButtonElement>;
  /** Whether to say that the first date is missing. */
  showsMissing: boolean;
}) {
  const isEveryWrong =
    value.every !== '' && parseEvery(value.every) === undefined;
  const isDateMissing = showsMissing && value.startsOn === null;
  return (
    <>
      {value.often === 'custom' && (
        <FormField id="repeat-every" label="Every">
          <div className="flex gap-2">
            <Input
              id="repeat-every"
              inputMode="numeric"
              autoComplete="off"
              className="w-16"
              aria-invalid={isEveryWrong}
              aria-describedby={isEveryWrong ? 'repeat-every-error' : undefined}
              value={value.every}
              onChange={({ target }) =>
                onChange({ ...value, every: target.value })
              }
            />
            <OptionSelect
              aria-label="Unit"
              className="flex-1"
              value={value.unit}
              options={unitOptions}
              onChange={(unit) => onChange({ ...value, unit })}
            />
          </div>
          {isEveryWrong && (
            <p
              id="repeat-every-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {EVERY_INVALID}
            </p>
          )}
        </FormField>
      )}
      <FormField id="repeat-from" label="Next one is due">
        <OptionSelect
          id="repeat-from"
          className="w-full"
          value={value.repeatFrom}
          options={repeatFromOptions}
          onChange={(repeatFrom) => onChange({ ...value, repeatFrom })}
        />
      </FormField>
      <FormField id="starts-on" label="First due date">
        <FormDatePicker
          ref={startsOnButton}
          id="starts-on"
          label="First due date"
          value={value.startsOn}
          onChange={(startsOn) => onChange({ ...value, startsOn })}
          aria-invalid={isDateMissing}
          aria-describedby={isDateMissing ? 'starts-on-error' : undefined}
        />
        {isDateMissing && (
          <p
            id="starts-on-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {FIRST_DATE_NEEDED}
          </p>
        )}
      </FormField>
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
  const dates = useQuery({
    queryKey: ['recurring-tasks', 'dates', query],
    queryFn: () => previewDates(query),
  });
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {describeSchedule(previewedSchedule(schedule, query, dates.data))}.{' '}
      {dates.data
        ? `${describeDates(dates.data)}.`
        : dates.error
          ? 'Could not load the next dates.'
          : // The dates before a change would not match the new words.
            'Next: …'}
    </p>
  );
}
