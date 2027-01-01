'use client';

import type { Area, Book, BookMatch } from '@personal-assistant/api-client';
import {
  AUTHOR_MAX,
  FINDING_MATCHES,
  bookStatusColors,
  bookStatusLabels,
  ifActive,
  MATCH_DELAY,
  MATCH_HINT,
  MATCHES_FAILED,
  NO_MATCH,
  NONE,
  pastShortcuts,
  placeOptions,
  ratingOptions,
  TITLE_MAX,
  toMatchTitle,
  toOptions,
} from '@personal-assistant/shared';
import { PenLineIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BookMatchList } from '@/components/book-match-list';
import {
  CreateDialog,
  CreateForm,
  FormField,
  FormProperties,
} from '@/components/create-dialog';
import { DescriptionField } from '@/components/description';
import { FormDatePicker } from '@/components/date-picker';
import { MultiSelect, OptionSelect } from '@/components/option-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAddFirstCover, useBookMatches } from '@/hooks/use-book-covers';
import { useCreateBook } from '@/hooks/use-book-mutations';

type FormProps = {
  /** The status a new book starts with. */
  status: Book['status'];
  /** An area it starts in, unless that is archived. */
  areaId?: string;
  areas: Area[];
};

export const CreateBook = (props: FormProps) => (
  <CreateDialog title="New book">
    {(close) => <NewBook {...props} onClose={close} />}
  </CreateDialog>
);

/** Looks for the book first, so that there is rarely a form to fill in. */
function NewBook({ onClose, ...props }: FormProps & { onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [isForm, setIsForm] = useState(false);
  return isForm ? (
    <BookForm {...props} title={title} onCreated={onClose} />
  ) : (
    <FindBook
      {...props}
      title={title}
      onType={setTitle}
      onFillIn={() => setIsForm(true)}
      onClose={onClose}
    />
  );
}

function FindBook({
  status,
  areaId = '',
  areas,
  title,
  onType,
  onFillIn,
  onClose,
}: FormProps & {
  title: string;
  onType: (title: string) => void;
  onFillIn: () => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const create = useCreateBook();
  const addFirstCover = useAddFirstCover();
  // Lags behind, so that not every letter is looked for.
  const [searched, setSearched] = useState(title);
  useEffect(() => {
    const timer = setTimeout(() => setSearched(title), MATCH_DELAY);
    return () => clearTimeout(timer);
  }, [title]);
  const query = useBookMatches(searched);
  // Those of an earlier title stay while the next is looked for.
  const matches = toMatchTitle(title) === null ? undefined : query.data;

  function choose({ title, author, openLibraryCoverId }: BookMatch) {
    create.mutate(
      {
        title,
        author,
        status,
        areaIds: ifActive(areas, areaId) ? [areaId] : [],
      },
      {
        onSuccess: (book) => {
          void addFirstCover(book.id, openLibraryCoverId);
          onClose();
          router.push(`/books/${book.id}`);
        },
      },
    );
  }

  return (
    <form
      className="flex flex-col gap-4 max-sm:p-4"
      onSubmit={(event) => {
        event.preventDefault();
        onFillIn();
      }}
    >
      <FormField id="title" label="Title">
        <Input
          id="title"
          autoFocus
          autoComplete="off"
          maxLength={TITLE_MAX}
          value={title}
          onChange={(event) => onType(event.target.value)}
        />
      </FormField>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {matches
          ? matches.length > 0
            ? MATCH_HINT
            : NO_MATCH
          : query.error
            ? MATCHES_FAILED
            : query.isLoading && FINDING_MATCHES}
      </p>
      {matches && matches.length > 0 && (
        <div className="-mt-1.5 max-sm:-mb-4">
          <BookMatchList
            matches={matches}
            disabled={create.isPending}
            onChoose={choose}
          />
        </div>
      )}
      <div className="flex justify-between gap-2 max-sm:-mx-4">
        <Button
          type="submit"
          variant="secondary"
          className="max-sm:h-16! max-sm:flex-1 max-sm:justify-start max-sm:gap-3.5 max-sm:rounded-none! max-sm:border-y-0! max-sm:bg-transparent max-sm:px-4 max-sm:text-base max-sm:font-normal max-sm:[&_svg]:mx-3 max-sm:[&_svg]:size-5"
        >
          <PenLineIcon />
          Fill it in myself
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="max-sm:hidden"
          onClick={onClose}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function BookForm({
  title: initialTitle,
  status: initialStatus,
  areaId = '',
  areas,
  onCreated,
}: FormProps & { title: string; onCreated: () => void }) {
  const [title, setTitle] = useState(initialTitle);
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
  const addFirstCover = useAddFirstCover();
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
          {
            onSuccess: ({ id }) => {
              void addFirstCover(id);
              onCreated();
            },
          },
        )
      }
    >
      <FormField id="title" label="Title">
        <Input
          id="title"
          required
          autoFocus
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
      <DescriptionField value={description} onChange={setDescription} />
      <FormProperties>
        <div className="sm:grid sm:grid-cols-2 sm:gap-4">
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
            options={placeOptions(areas)}
            empty="No areas yet."
            onChange={setAreaIds}
          />
        </FormField>
      </FormProperties>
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
  <FormField
    id={id}
    label={label}
    // A row that does nothing would only take up space on a phone.
    className={disabled ? 'max-sm:hidden' : undefined}
  >
    <FormDatePicker
      id={id}
      label={label}
      value={value}
      shortcuts={pastShortcuts}
      disabled={disabled}
      onChange={onChange}
      empty={isFilledIn ? 'Today' : undefined}
      className={!value && isFilledIn ? 'text-muted-foreground' : undefined}
    />
  </FormField>
);
