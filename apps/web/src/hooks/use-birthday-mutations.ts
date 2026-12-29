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

export const useUpdateBirthday = (birthday: Birthday) =>
  useChange(
    { verb: 'update', item: 'birthday' },
    ['birthdays'],
    (body: UpdateBirthday) => updateBirthday(birthday.id, body),
  );

export const useArchiveOrRestoreBirthday = (birthday: Birthday) =>
  useArchiveOrRestore('birthday', birthday, ['birthdays'], {
    archive: archiveBirthday,
    restore: restoreBirthday,
  });
