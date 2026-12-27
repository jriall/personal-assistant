import type { ItemView } from '@personal-assistant/api-client';
import type { Option } from './options';

/** Longer than other descriptions, because it is the note itself. */
export const NOTE_DESCRIPTION_MAX = 100_000;

/** The API's filter for notes without a project, or without an area. */
export const NO_PLACE = 'none';

/** The value of a project or area filter, or undefined if it is not a choice. */
export const findPlace = (
  options: Option<string | null>[],
  id: string | null,
) => options.find(({ value }) => value === id)?.value ?? undefined;

export const emptyNotes = (view: ItemView) =>
  view === 'archived' ? 'Nothing is archived.' : 'No notes yet.';
