'use client';

import type { Birthday } from '@personal-assistant/api-client';
import { describeNext, EMPTY, NAME_MAX } from '@personal-assistant/shared';
import { ArchiveBirthdayButton } from '@/components/archive-birthday-button';
import { BirthDateCell } from '@/components/birthday-form';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  TabTitle,
} from '@/components/details-page';
import { TextCell } from '@/components/editable-cells';
import { LoadError } from '@/components/load-error';
import { useUpdateBirthday } from '@/hooks/use-birthday-mutations';
import { useBirthdays } from '@/hooks/use-lists';

export function BirthdayDetails({ id }: { id: string }) {
  const birthdays = useBirthdays();
  // The list holds every birthday, so there is no need to ask for this one.
  const birthday = birthdays.data?.find((candidate) => candidate.id === id);
  if (birthday) {
    return (
      <DetailsPage
        item="birthday"
        name={birthday.name}
        title={<BirthdayName birthday={birthday} />}
        archiveButton={<ArchiveBirthdayButton birthday={birthday} />}
        properties={
          <>
            <Property name="Birthday">
              <BirthDateCell birthday={birthday} />
            </Property>
            <Property name="Next">{describeNext(birthday) ?? EMPTY}</Property>
          </>
        }
        times={birthday}
      />
    );
  }
  if (birthdays.data) return <NotFound item="birthday" />;
  return birthdays.error ? (
    <>
      <TabTitle item="birthday" />
      <LoadError title="Could not load the birthday" queries={[birthdays]} />
    </>
  ) : (
    <DetailsSkeleton item="birthday" />
  );
}

function BirthdayName({ birthday }: { birthday: Birthday }) {
  const save = useUpdateBirthday(birthday, 'name');
  return (
    <TextCell
      label="Name"
      value={birthday.name}
      maxLength={NAME_MAX}
      className="font-semibold"
      isSaving={save.isPending}
      onSave={(name, onSuccess) => save.mutate({ name }, { onSuccess })}
    />
  );
}
