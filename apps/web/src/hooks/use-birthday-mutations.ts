import type { Birthday, UpdateBirthday } from '@personal-assistant/api-client';
import { useArchiveOrRestore, useChange } from '@/hooks/use-change';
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

/** `property` names what is being changed, for the toast. */
export const useUpdateBirthday = (birthday: Birthday, property: string) =>
  useChange(
    { verb: 'update', item: 'birthday', property },
    ['birthdays'],
    (body: UpdateBirthday) => updateBirthday(birthday.id, body),
  );

export const useArchiveOrRestoreBirthday = (birthday: Birthday) =>
  useArchiveOrRestore('birthday', birthday, ['birthdays'], {
    archive: archiveBirthday,
    restore: restoreBirthday,
  });
