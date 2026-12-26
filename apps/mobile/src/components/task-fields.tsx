import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  available,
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

export type TaskFieldValues = Pick<
  Task,
  'action' | 'status' | 'priority' | 'dueDate' | 'projectId' | 'areaId'
>;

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
  const project = projects.find(({ id }) => id === values.projectId);
  // A task in a project takes the project's area.
  const areaId = project ? project.areaId : values.areaId;
  return (
    <View>
      <OptionField
        label="Action"
        value={values.action}
        options={toOptions(actionLabels, actionColors)}
        onChange={(action) => onChange({ action }, 'action')}
      />
      <OptionField
        label="Status"
        value={values.status}
        options={toOptions(statusLabels, statusColors)}
        onChange={(status) => onChange({ status }, 'status')}
      />
      <OptionField
        label="Priority"
        value={values.priority}
        options={[NONE, ...toOptions(priorityLabels, priorityColors)]}
        onChange={(priority) => onChange({ priority }, 'priority')}
      />
      <DateField
        label="Due date"
        value={values.dueDate}
        isOverdue={isOverdue}
        error={dueDateError}
        onChange={(dueDate) => onChange({ dueDate }, 'due date')}
      />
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
    </View>
  );
}
