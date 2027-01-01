import type { Area, Book } from '@personal-assistant/api-client';
import {
  bookStatusColors,
  bookStatusLabels,
  NONE,
  pastShortcuts,
  placeOptions,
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

type Props = {
  values: BookFieldValues;
  areas: Area[];
  /** `property` names what changed. */
  onChange: (changes: Partial<BookFieldValues>, property: string) => void;
};

/** Every property of a new book except its text. */
export const NewBookFields = (props: Props) => (
  <View>
    <OptionField
      label="Status"
      value={props.values.status}
      options={statusOptions}
      onChange={(status) => props.onChange({ status }, 'status')}
    />
    <OptionField
      label="Rating"
      value={props.values.rating}
      options={ratingChoices}
      onChange={(rating) => props.onChange({ rating }, 'rating')}
    />
    <OtherFields {...props} isNew />
  </View>
);

/** The properties of a saved book that its page shows as rows. */
export const BookFields = (props: Props) => (
  <View>
    <OtherFields {...props} />
  </View>
);

const OtherFields = ({
  values,
  areas,
  isNew = false,
  onChange,
}: Props & {
  /** Says which date the API will fill in if none is chosen. */
  isNew?: boolean;
}) => (
  <>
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
      options={placeOptions(areas, values.areaIds)}
      empty="No areas yet."
      trailing={
        // Leaving a new book would lose it.
        !isNew && <OpenAreasButton ids={values.areaIds} areas={areas} />
      }
      onChange={(areaIds) => onChange({ areaIds }, 'areas')}
    />
  </>
);
