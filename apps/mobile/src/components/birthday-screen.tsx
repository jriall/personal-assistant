import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { BirthdayForm } from '@/components/birthday-form';
import { ArchiveButton, DetailsPlaceholder, Times } from '@/components/details';
import { FormScreen } from '@/components/form-screen';
import { RefreshError } from '@/components/refresh-error';
import { birthdaysQuery } from '@/lib/api';
import { isFromThisRun } from '@/lib/saved-lists';

export function BirthdayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The list holds every birthday, so there is no need to ask for this one.
  const birthdays = useQuery(birthdaysQuery);
  const birthday = birthdays.data?.find((candidate) => candidate.id === id);
  if (!birthday)
    return <DetailsPlaceholder kind="birthday" queries={[birthdays]} />;
  // An old copy could replace newer changes.
  const canEdit = isFromThisRun(birthdays.dataUpdatedAt);
  return (
    <FormScreen>
      <RefreshError name="this birthday" queries={[birthdays]} />
      <BirthdayForm
        // Starts again with what was loaded, once it can be edited.
        key={`${id} ${canEdit}`}
        saved={birthday}
        editable={canEdit}
      />
      <Times item={birthday} />
      <ArchiveButton kind="birthday" item={birthday} />
    </FormScreen>
  );
}
