import { expect, it } from 'vitest';
import { failureMessage, successMessage } from './changes';

it('names the item, and the property if only one changed', () => {
  const dueDate = {
    verb: 'update',
    item: 'task',
    property: 'due date',
  } as const;
  expect(successMessage(dueDate)).toBe('Task due date updated successfully');
  expect(failureMessage(dueDate)).toBe("Couldn't update task due date");

  const project = { verb: 'archive', item: 'project' } as const;
  expect(successMessage(project)).toBe('Project archived successfully');
  expect(failureMessage(project)).toBe("Couldn't archive project");

  const planta = { verb: 'connect', item: 'Planta' } as const;
  expect(successMessage(planta)).toBe('Planta connected successfully');
  expect(failureMessage(planta)).toBe("Couldn't connect Planta");
});
