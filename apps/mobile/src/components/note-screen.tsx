import type { Area, Note, Project } from '@personal-assistant/api-client';
import { TITLE_MAX } from '@personal-assistant/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { AddCoverButton, Cover } from '@/components/cover';
import {
  DescriptionInput,
  DetailsPlaceholder,
  HeadingInput,
  ItemHeader,
  Properties,
  Times,
} from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { RefreshError } from '@/components/refresh-error';
import { PlaceFields, type Place } from '@/components/place-fields';
import { useCoverEditor } from '@/hooks/use-cover-editor';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { useItemText } from '@/hooks/use-item-text';
import { areasQuery, noteQuery, projectsQuery } from '@/lib/api';
import { noteText } from '@/lib/item-text';
import { findInLists, isFromThisRun } from '@/lib/saved-lists';
import { update } from '@/lib/note-changes';

export function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const note = useQuery({
    ...noteQuery(id),
    // Shown at once, and the only copy when there is no connection.
    initialData: () => findInLists(queryClient, 'notes', id)?.item,
    initialDataUpdatedAt: () =>
      findInLists(queryClient, 'notes', id)?.updatedAt,
  });
  const projects = useQuery(projectsQuery);
  const areas = useQuery(areasQuery);
  const queries = [note, projects, areas];

  if (note.data && projects.data && areas.data) {
    return (
      <NoteEditor
        key={id}
        note={note.data}
        projects={projects.data}
        areas={areas.data}
        canEditText={isFromThisRun(note.dataUpdatedAt)}
        notice={<RefreshError name="this note" queries={queries} />}
      />
    );
  }
  return <DetailsPlaceholder kind="note" queries={queries} />;
}

/** Shows a note. Everything can be edited in place, and saves by itself. */
function NoteEditor({
  note,
  projects,
  areas,
  canEditText,
  notice,
}: {
  note: Note;
  projects: Project[];
  areas: Area[];
  /**
   * False until an old copy has been refreshed. Text saves by itself, so
   * editing an old copy could replace what was written on another device.
   */
  canEditText: boolean;
  notice: ReactNode;
}) {
  const title = useItemText(noteText(note.id, 'title'), note.title);
  const description = useItemText(
    noteText(note.id, 'description'),
    note.description ?? '',
  );
  // What was chosen is shown while it is being saved.
  const { pending, change } = useFieldChanges<Place>((changes, property) =>
    update(note.id, changes, property),
  );
  const cover = useCoverEditor('note', note);
  return (
    <FormScreen>
      <ItemHeader
        kind="note"
        item={note}
        extraButton={<AddCoverButton editor={cover} />}
      />
      <Cover editor={cover} />
      {notice}
      <HeadingInput
        label="Title"
        text={title}
        maxLength={TITLE_MAX}
        editable={canEditText}
      />
      <Properties>
        <PlaceFields
          values={{ ...note, ...pending }}
          projects={projects}
          areas={areas}
          canOpen
          isOneLine
          onChange={change}
        />
      </Properties>
      <DescriptionInput
        kind="note"
        item={note}
        text={description}
        editable={canEditText}
      />
      <Times item={note} />
    </FormScreen>
  );
}
