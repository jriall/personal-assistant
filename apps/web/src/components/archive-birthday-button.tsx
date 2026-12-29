import type { Birthday } from '@personal-assistant/api-client';
import { ArchiveButton } from '@/components/archive-button';
import { useArchiveOrRestoreBirthday } from '@/hooks/use-birthday-mutations';

export const ArchiveBirthdayButton = ({
  birthday,
  isIcon,
}: {
  birthday: Birthday;
  isIcon?: boolean;
}) => (
  <ArchiveButton
    name={birthday.name}
    isArchived={birthday.archivedAt !== null}
    change={useArchiveOrRestoreBirthday(birthday)}
    isIcon={isIcon}
  />
);
