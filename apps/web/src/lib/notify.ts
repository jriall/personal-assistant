import { toast } from '@/components/ui/toast';
import { RequestError } from '@/lib/api';

export type Change = {
  verb: 'create' | 'update' | 'archive' | 'restore';
  item: 'task' | 'project' | 'area';
  /** Names what changed, never its value. */
  property?: string;
};

/** "Task due date updated successfully" */
export function notifySuccess({ verb, item, property }: Change) {
  const subject = property ? `${item} ${property}` : item;
  toast.add({
    type: 'success',
    title: `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${verb}d successfully`,
  });
}

/** "Couldn't update task due date", followed by the reason. */
export function notifyFailure({ verb, item, property }: Change, error: Error) {
  toast.add({
    type: 'error',
    title: `Couldn't ${verb} ${property ? `${item} ${property}` : item}`,
    // Anything else is the browser's own wording for an unreachable server.
    description:
      error instanceof RequestError
        ? error.message
        : 'Could not reach the server. Please try again.',
    priority: 'high',
    timeout: 10_000,
  });
}
