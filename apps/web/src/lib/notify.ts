import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/lib/api';

const pastTense = {
  create: 'created',
  update: 'updated',
  archive: 'archived',
  restore: 'restored',
  'sign out': 'signed out',
};

export type Change = {
  verb: keyof typeof pastTense;
  item: 'task' | 'project' | 'area' | 'device';
  /** Names what changed, never its value. */
  property?: string;
};

/** "Task due date updated successfully" */
export function notifySuccess({ verb, item, property }: Change) {
  const subject = property ? `${item} ${property}` : item;
  toast.add({
    type: 'success',
    title: `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${pastTense[verb]} successfully`,
  });
}

/** "Couldn't update task due date", followed by the reason. */
export function notifyFailure({ verb, item, property }: Change, error: Error) {
  toast.add({
    type: 'error',
    title: `Couldn't ${verb} ${property ? `${item} ${property}` : item}`,
    description: errorMessage(error),
    priority: 'high',
    timeout: 10_000,
  });
}
