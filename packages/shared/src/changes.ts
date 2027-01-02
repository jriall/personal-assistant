const pastTense = {
  create: 'created',
  update: 'updated',
  archive: 'archived',
  restore: 'restored',
  add: 'added',
  open: 'opened',
  delete: 'deleted',
  remove: 'removed',
  pause: 'paused',
  resume: 'resumed',
  stop: 'stopped',
  skip: 'skipped',
  dismiss: 'dismissed',
  connect: 'connected',
  'sign out': 'signed out',
};

export type Change = {
  verb: keyof typeof pastTense;
  item:
    | 'task'
    | 'recurring task'
    | 'project'
    | 'area'
    | 'book'
    | 'note'
    | 'birthday'
    | 'habit'
    | 'image'
    | 'cover'
    | 'attachment'
    | 'link'
    | 'device'
    | 'notification'
    | 'notifications'
    | 'Planta';
  /** Names what changed, never its value. */
  property?: string;
};

const subjectOf = ({ item, property }: Change) =>
  property ? `${item} ${property}` : item;

/** "Task due date updated successfully" */
export function successMessage(change: Change) {
  const subject = subjectOf(change);
  return `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${pastTense[change.verb]} successfully`;
}

/** "Couldn't update task due date". Show the reason after it. */
export const failureMessage = (change: Change) =>
  `Couldn't ${change.verb} ${subjectOf(change)}`;
