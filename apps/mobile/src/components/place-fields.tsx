import type { Area, Project } from '@personal-assistant/api-client';
import { available } from '@personal-assistant/shared';
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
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
  isOneLine = false,
  areaSuggestion,
  onChange,
}: {
  values: Place;
  projects: Project[];
  areas: Area[];
  /** For a saved item, where leaving loses nothing. */
  canOpen?: boolean;
  /** Side by side, to leave more room for what is below. */
  isOneLine?: boolean;
  /** Offers an area at the end of its row, for a new task. */
  areaSuggestion?: ReactNode;
  /** `property` names what changed. */
  onChange: (changes: Partial<Place>, property: string) => void;
}) {
  const project = projects.find(({ id }) => id === values.projectId);
  // Something in a project takes the project's area.
  const areaId = project ? project.areaId : values.areaId;
  const fields = (
    <>
      <OptionField
        label="Project"
        isShared={isOneLine}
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
        isShared={isOneLine}
        value={areaId}
        options={available(areas, areaId)}
        href={canOpen ? openPlace('areas', areas, areaId) : undefined}
        disabled={project !== undefined}
        trailing={areaSuggestion}
        onChange={(newAreaId) => onChange({ areaId: newAreaId }, 'area')}
      />
    </>
  );
  return isOneLine ? <View className="flex-row gap-4">{fields}</View> : fields;
}
