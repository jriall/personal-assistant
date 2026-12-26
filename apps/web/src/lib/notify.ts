import { toast } from '@/components/ui/toast';

type Change = {
  verb: 'create' | 'update' | 'archive';
  item: 'task';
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
    description: error.message,
    priority: 'high',
    timeout: 10_000,
  });
}
