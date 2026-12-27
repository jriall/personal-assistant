import type { Area, Project } from '@personal-assistant/api-client';
import { available } from '@personal-assistant/shared';
import { OptionField } from '@/components/option-field';

export type Place = { projectId: string | null; areaId: string | null };

/** The project and area of a task or note. */
export function PlaceFields({
  values,
  projects,
  areas,
  onChange,
}: {
  values: Place;
  projects: Project[];
  areas: Area[];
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
        onChange={(projectId) => onChange({ projectId }, 'project')}
      />
      <OptionField
        label="Area"
        value={areaId}
        options={available(areas, areaId)}
        disabled={project !== undefined}
        onChange={(newAreaId) => onChange({ areaId: newAreaId }, 'area')}
      />
    </>
  );
}
