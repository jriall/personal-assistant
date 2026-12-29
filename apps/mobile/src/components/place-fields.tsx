import type { Area, Project } from '@personal-assistant/api-client';
import { available } from '@personal-assistant/shared';
import type { Href } from 'expo-router';
import { OptionField } from '@/components/option-field';

export type Place = { projectId: string | null; areaId: string | null };

/** The page of a project or area, if there is one. */
export const openPlace = (
  kind: 'projects' | 'areas',
  items: (Project | Area)[],
  id: string | null,
): Href | undefined =>
  id !== null && items.some((item) => item.id === id)
    ? { pathname: `/${kind}/[id]`, params: { id } }
    : undefined;

/** The project and area of a task or note. */
export function PlaceFields({
  values,
  projects,
  areas,
  canOpen = false,
  onChange,
}: {
  values: Place;
  projects: Project[];
  areas: Area[];
  /** For a saved item, where leaving loses nothing. */
  canOpen?: boolean;
  /** `property` names what changed. */
  onChange: (changes: Partial<Place>, property: string) => void;
}) {
  const project = projects.find(({ id }) => id === values.projectId);
  // Something in a project takes the project's area.
  const areaId = project ? project.areaId : values.areaId;
  return (
    <>
      <OptionField
        label="Project"
        value={values.projectId}
        options={available(projects, values.projectId)}
        href={
          canOpen
            ? openPlace('projects', projects, values.projectId)
            : undefined
        }
        onChange={(projectId) => onChange({ projectId }, 'project')}
      />
      <OptionField
        label="Area"
        value={areaId}
        options={available(areas, areaId)}
        href={canOpen ? openPlace('areas', areas, areaId) : undefined}
        disabled={project !== undefined}
        onChange={(newAreaId) => onChange({ areaId: newAreaId }, 'area')}
      />
    </>
  );
}
