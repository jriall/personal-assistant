'use client';

import type { Area, Book } from '@personal-assistant/api-client';
import {
  AUTHOR_MAX,
  bookAreaOptions,
  bookStatusColors,
  bookStatusLabels,
  DESCRIPTION_MAX,
  EMPTY,
  formatDate,
  ifActive,
  NONE,
  pastShortcuts,
  ratingOptions,
  TITLE_MAX,
  toOptions,
} from '@personal-assistant/shared';
import { CalendarIcon } from 'lucide-react';
import { useState } from 'react';
import {
  CreateDialog,
  CreateForm,
  FormField,
} from '@/components/create-dialog';
import { DatePicker } from '@/components/date-picker';
import { MultiSelect, OptionSelect } from '@/components/option-select';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCreateBook } from '@/hooks/use-book-mutations';
import { cn } from '@/lib/utils';

type FormProps = {
  /** The status a new book starts with. */
  status: Book['status'];
  /** An area it starts in, unless that is archived. */
  areaId?: string;
  areas: Area[];
};

export const CreateBook = (props: FormProps) => (
  <CreateDialog title="New book">
    {(close) => <BookForm {...props} onCreated={close} />}
  </CreateDialog>
);

function BookForm({
  status: initialStatus,
  areaId = '',
  areas,
  onCreated,
}: FormProps & { onCreated: () => void }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [rating, setRating] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<string | null>(null);
  const [finishDate, setFinishDate] = useState<string | null>(null);
  const [areaIds, setAreaIds] = useState(
    ifActive(areas, areaId) ? [areaId] : [],
  );
  const create = useCreateBook();
  const isRead = status === 'read';

  return (
    <CreateForm
      canSubmit={title.trim() !== '' && !create.isPending}
      onSubmit={() =>
        create.mutate(
          {
            title,
            author: author.trim() || null,
            description: description.trim() || null,
            status,
            rating,
            // The API fills in a date that is left out, but not one that is null.
            startDate: startDate ?? undefined,
            finishDate: (isRead && finishDate) || undefined,
            areaIds,
          },
          { onSuccess: onCreated },
        )
      }
    >
      <FormField id="title" label="Title">
        <Input
          id="title"
          required
          autoComplete="off"
          maxLength={TITLE_MAX}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </FormField>
      <FormField id="author" label="Author">
        <Input
          id="author"
          autoComplete="off"
          maxLength={AUTHOR_MAX}
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
        />
      </FormField>
      <FormField id="description" label="Description">
        <Textarea
          id="description"
          maxLength={DESCRIPTION_MAX}
          className="max-h-60"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="status" label="Status">
          <OptionSelect
            id="status"
            className="w-full"
            value={status}
            options={toOptions(bookStatusLabels, bookStatusColors)}
            onChange={setStatus}
          />
        </FormField>
        <FormField id="rating" label="Rating">
          <OptionSelect<number | null>
            id="rating"
            className="w-full"
            value={rating}
            options={[NONE, ...ratingOptions]}
            onChange={setRating}
          />
        </FormField>
        <DateField
          id="start-date"
          label="Started"
          value={startDate}
          isFilledIn={status === 'reading'}
          onChange={setStartDate}
        />
        <DateField
          id="finish-date"
          label="Finished"
          value={isRead ? finishDate : null}
          isFilledIn={isRead}
          disabled={!isRead}
          onChange={setFinishDate}
        />
      </div>
      <FormField id="areas" label="Areas">
        <MultiSelect
          id="areas"
          className="w-full"
          values={areaIds}
          options={bookAreaOptions(areas)}
          empty="No areas yet."
          onChange={setAreaIds}
        />
      </FormField>
    </CreateForm>
  );
}

const DateField = ({
  id,
  label,
  value,
  isFilledIn,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string | null;
  /** Says that the API uses today if no date is chosen. */
  isFilledIn: boolean;
  disabled?: boolean;
  onChange: (value: string | null) => void;
}) => (
  <FormField id={id} label={label}>
    <DatePicker
      id={id}
      label={label}
      value={value}
      shortcuts={pastShortcuts}
      disabled={disabled}
      onChange={onChange}
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'w-full justify-between border-input bg-card font-normal hover:bg-card aria-expanded:bg-card',
        !value && isFilledIn && 'text-muted-foreground',
      )}
    >
      {value ? formatDate(value) : isFilledIn ? 'Today' : EMPTY}
      <CalendarIcon className="text-muted-foreground" />
    </DatePicker>
  </FormField>
);
