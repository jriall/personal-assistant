import type { Area, Book } from '@personal-assistant/api-client';
import {
  bookAreaOptions,
  bookStatusColors,
  bookStatusLabels,
  NONE,
  pastShortcuts,
  ratingOptions,
  type Option,
  toOptions,
} from '@personal-assistant/shared';
import { View } from 'react-native';
import { DateField } from '@/components/date-field';
import { MultiOptionField } from '@/components/multi-option-field';
import { OpenAreasButton } from '@/components/open-button';
import { OptionField } from '@/components/option-field';

export type BookFieldValues = Pick<
  Book,
  'status' | 'rating' | 'startDate' | 'finishDate' | 'areaIds'
>;

export const statusOptions = toOptions(bookStatusLabels, bookStatusColors);
export const ratingChoices: Option<number | null>[] = [NONE, ...ratingOptions];

/** Every property of a book except its text, for a new book or a saved one. */
export const BookFields = ({
  values,
  areas,
  isNew,
  canOpenAreas,
  onChange,
}: {
  values: BookFieldValues;
  areas: Area[];
  /** Says which date the API will fill in if none is chosen. */
  isNew?: boolean;
  /** For a saved book, where leaving loses nothing. */
  canOpenAreas?: boolean;
  /** `property` names what changed. */
  onChange: (changes: Partial<BookFieldValues>, property: string) => void;
}) => (
  <View>
    <OptionField
      label="Status"
      value={values.status}
      options={statusOptions}
      onChange={(status) => onChange({ status }, 'status')}
    />
    <OptionField
      label="Rating"
      value={values.rating}
      options={ratingChoices}
      onChange={(rating) => onChange({ rating }, 'rating')}
    />
    <DateField
      label="Started"
      value={values.startDate}
      shortcuts={pastShortcuts}
      defaultsToToday={isNew && values.status === 'reading'}
      onChange={(startDate) => onChange({ startDate }, 'start date')}
    />
    {/* The API only accepts one for a book that has been read. */}
    {values.status === 'read' && (
      <DateField
        label="Finished"
        value={values.finishDate}
        shortcuts={pastShortcuts}
        defaultsToToday={isNew}
        onChange={(finishDate) => onChange({ finishDate }, 'finish date')}
      />
    )}
    <MultiOptionField
      label="Areas"
      values={values.areaIds}
      options={bookAreaOptions(areas, values.areaIds)}
      empty="No areas yet."
      trailing={
        canOpenAreas && <OpenAreasButton ids={values.areaIds} areas={areas} />
      }
      onChange={(areaIds) => onChange({ areaIds }, 'areas')}
    />
  </View>
);
