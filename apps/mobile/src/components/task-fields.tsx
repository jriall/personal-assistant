import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  NONE,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
  toOptions,
} from '@personal-assistant/shared';
import { View } from 'react-native';
import { DateField } from '@/components/date-field';
import { OptionField } from '@/components/option-field';
import { PlaceFields } from '@/components/place-fields';

export type TaskFieldValues = Pick<
  Task,
  'action' | 'status' | 'priority' | 'dueDate' | 'projectId' | 'areaId'
>;

export const actionOptions = toOptions(actionLabels, actionColors);
export const statusOptions = toOptions(statusLabels, statusColors);
export const priorityOptions = [
  NONE,
  ...toOptions(priorityLabels, priorityColors),
];

/** Every property of a task except its text, for a new task or a saved one. */
export function TaskFields({
  values,
  projects,
  areas,
  isOverdue,
  dueDateError,
  onChange,
}: {
  values: TaskFieldValues;
  projects: Project[];
  areas: Area[];
  isOverdue: boolean;
  dueDateError?: string;
  /** `property` names what changed. */
  onChange: (changes: Partial<TaskFieldValues>, property: string) => void;
}) {
  return (
    <View>
      <OptionField
        label="Action"
        value={values.action}
        options={actionOptions}
        onChange={(action) => onChange({ action }, 'action')}
      />
      <OptionField
        label="Status"
        value={values.status}
        options={statusOptions}
        onChange={(status) => onChange({ status }, 'status')}
      />
      <OptionField
        label="Priority"
        value={values.priority}
        options={priorityOptions}
        onChange={(priority) => onChange({ priority }, 'priority')}
      />
      <DateField
        label="Due date"
        value={values.dueDate}
        isOverdue={isOverdue}
        error={dueDateError}
        onChange={(dueDate) => onChange({ dueDate }, 'due date')}
      />
      <PlaceFields
        values={values}
        projects={projects}
        areas={areas}
        onChange={onChange}
      />
    </View>
  );
}
