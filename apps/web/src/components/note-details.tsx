'use client';

import type { Area, Note, Project } from '@personal-assistant/api-client';
import { RequestError } from '@personal-assistant/shared';
import { useQuery } from '@tanstack/react-query';
import { Description } from '@/components/description';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  TabTitle,
} from '@/components/details-page';
import { LoadError } from '@/components/load-error';
import {
  ArchiveNoteButton,
  NoteAreaCell,
  NoteProjectCell,
  NoteTitleCell,
} from '@/components/note-cells';
import { PlaceLink } from '@/components/place-link';
import { useAreas, useProjects } from '@/hooks/use-lists';
import { getNote } from '@/lib/api';

export function NoteDetails({ id }: { id: string }) {
  const note = useQuery({
    queryKey: ['notes', id],
    queryFn: () => getNote(id),
  });
  const projects = useProjects();
  const areas = useAreas();
  const queries = [note, projects, areas];

  if (note.data && projects.data && areas.data) {
    return (
      <Details note={note.data} projects={projects.data} areas={areas.data} />
    );
  }
  // An address that is not an ID at all is a bad request.
  if (
    note.error instanceof RequestError &&
    [400, 404].includes(note.error.status)
  ) {
    return <NotFound item="note" />;
  }
  if (queries.some((query) => query.error)) {
    return (
      <>
        <TabTitle item="note" />
        <LoadError title="Could not load the note" queries={queries} />
      </>
    );
  }
  return <DetailsSkeleton item="note" />;
}

function Details({
  note,
  projects,
  areas,
}: {
  note: Note;
  projects: Project[];
  areas: Area[];
}) {
  return (
    <DetailsPage
      item="note"
      name={note.title}
      cover={{ kind: 'note', item: note }}
      title={<NoteTitleCell note={note} className="font-semibold" />}
      times={note}
      archiveButton={<ArchiveNoteButton note={note} />}
      properties={
        <>
          <Property name="Project">
            <NoteProjectCell note={note} projects={projects} />
            <PlaceLink kind="projects" id={note.projectId} items={projects} />
          </Property>
          <Property name="Area">
            <NoteAreaCell note={note} areas={areas} />
            <PlaceLink kind="areas" id={note.areaId} items={areas} />
          </Property>
        </>
      }
    >
      <Description kind="note" item={note} />
    </DetailsPage>
  );
}
