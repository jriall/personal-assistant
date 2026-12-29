import type { Area, Project } from '@personal-assistant/api-client';
import { CreateNote } from '@/components/create-note';
import { Section } from '@/components/details-page';
import { NoteTable } from '@/components/note-table';

/** The notes in a project or area that are not archived. */
export const NoteSection = ({
  item,
  place,
  canAdd,
  projects,
  areas,
}: {
  item: 'project' | 'area';
  /** The project or area that the notes are in. */
  place: { projectId: string } | { areaId: string };
  canAdd: boolean;
  projects: Project[];
  areas: Area[];
}) => (
  <Section
    title="Notes"
    createButton={
      canAdd && <CreateNote {...place} projects={projects} areas={areas} />
    }
  >
    <NoteTable
      query={{ view: 'active', ...place }}
      projects={projects}
      areas={areas}
      within={item}
      // Each list on the page is sorted separately.
      sortParams={{ sort: 'noteSort', direction: 'noteDirection' }}
      empty={`No notes in this ${item}.`}
    />
  </Section>
);
