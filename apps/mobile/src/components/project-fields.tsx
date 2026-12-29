import type { Area, Project } from '@personal-assistant/api-client';
import {
  available,
  projectStatusOptions,
  type Due,
} from '@personal-assistant/shared';
import { View } from 'react-native';
import { DateField } from '@/components/date-field';
import { OptionField } from '@/components/option-field';
import { openPlace } from '@/components/place-fields';

export type ProjectFieldValues = Pick<Project, 'status' | 'dueDate' | 'areaId'>;

/** Every property of a project except its text, for a new one or a saved one. */
export const ProjectFields = ({
  values,
  areas,
  due,
  canOpenArea = false,
  onChange,
}: {
  values: ProjectFieldValues;
  areas: Area[];
  /** Leave out for a new one. */
  due?: Due | null;
  /** For a saved project. */
  canOpenArea?: boolean;
  /** `property` names what changed. */
  onChange: (changes: Partial<ProjectFieldValues>, property: string) => void;
}) => (
  <View>
    <OptionField
      label="Status"
      value={values.status}
      options={projectStatusOptions}
      onChange={(status) => onChange({ status }, 'status')}
    />
    <DateField
      label="Due date"
      value={values.dueDate}
      due={due}
      onChange={(dueDate) => onChange({ dueDate }, 'due date')}
    />
    <OptionField
      label="Area"
      value={values.areaId}
      options={available(areas, values.areaId)}
      href={canOpenArea ? openPlace('areas', areas, values.areaId) : undefined}
      onChange={(areaId) => onChange({ areaId }, 'area')}
    />
  </View>
);
