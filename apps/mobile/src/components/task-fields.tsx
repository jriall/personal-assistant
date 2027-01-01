import type { Area, Project, Task } from '@personal-assistant/api-client';
import {
  actionColors,
  actionLabels,
  DUE_DATE_NEEDED,
  needsDueDate,
  NONE,
  priorityColors,
  priorityLabels,
  statusColors,
  statusLabels,
  toOptions,
  type Due,
} from '@personal-assistant/shared';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { DateField, DateSheet } from '@/components/date-field';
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

type ChangeTask = (
  changes: Partial<TaskFieldValues>,
  /** Names what changed. */
  property: string,
) => void;

/**
 * Wraps `change` for a saved task. Scheduling one that has no due date opens
 * `dueDateSheet` to ask for it, and changes both together.
 */
export function useAskForDueDate(task: TaskFieldValues, change: ChangeTask) {
  const [isAsking, setIsAsking] = useState(false);
  const changeOrAsk: ChangeTask = (changes, property) => {
    if (changes.action && needsDueDate({ ...task, ...changes })) {
      setIsAsking(true);
    } else {
      change(changes, property);
    }
  };
  return {
    change: changeOrAsk,
    dueDateSheet: (
      <DateSheet
        title={DUE_DATE_NEEDED}
        value={null}
        isRequired
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
        onChange={(dueDate) =>
          change({ action: 'scheduled', dueDate }, 'action and due date')
        }
      />
    ),
  };
}

/** Every property of a task except its text, for a new task or a saved one. */
export function TaskFields({
  values,
  projects,
  areas,
  due,
  dueDateError,
  isRepeating = false,
  canOpenPlaces,
  areaSuggestion,
  onChange,
}: {
  values: TaskFieldValues;
  projects: Project[];
  areas: Area[];
  /** Leave out for a new one. */
  due?: Due | null;
  dueDateError?: string;
  /** For a new recurring task, which always starts as a scheduled one. */
  isRepeating?: boolean;
  /** For a saved task. */
  canOpenPlaces?: boolean;
  /** For a new task. */
  areaSuggestion?: ReactNode;
  onChange: ChangeTask;
}) {
  return (
    <View>
      {!isRepeating && (
        <>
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
        </>
      )}
      <OptionField
        label="Priority"
        value={values.priority}
        options={priorityOptions}
        onChange={(priority) => onChange({ priority }, 'priority')}
      />
      {!isRepeating && (
        <DateField
          label="Due date"
          value={values.dueDate}
          due={due}
          error={dueDateError}
          onChange={(dueDate) => onChange({ dueDate }, 'due date')}
        />
      )}
      <PlaceFields
        values={values}
        projects={projects}
        areas={areas}
        canOpen={canOpenPlaces}
        areaSuggestion={areaSuggestion}
        onChange={onChange}
      />
    </View>
  );
}
