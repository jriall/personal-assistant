import type { Birthday, UpdateBirthday } from '@personal-assistant/api-client';
import { useChange } from '@/hooks/use-change';
import {
  archiveBirthday,
  createBirthday,
  restoreBirthday,
  updateBirthday,
} from '@/lib/api';

export const useCreateBirthday = () =>
  useChange(
    { verb: 'create', item: 'birthday' },
    ['birthdays'],
    createBirthday,
  );

export const useUpdateBirthday = (birthday: Birthday) =>
  useChange(
    { verb: 'update', item: 'birthday' },
    ['birthdays'],
    (body: UpdateBirthday) => updateBirthday(birthday.id, body),
  );

/** Archives an active birthday, or restores an archived one. */
export function useArchiveOrRestoreBirthday(birthday: Birthday) {
  const isActive = birthday.archivedAt === null;
  return useChange(
    { verb: isActive ? 'archive' : 'restore', item: 'birthday' },
    ['birthdays'],
    () => (isActive ? archiveBirthday : restoreBirthday)(birthday.id),
  );
}
