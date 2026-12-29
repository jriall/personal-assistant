'use client';

import {
  describeNext,
  EMPTY,
  formatBirthday,
} from '@personal-assistant/shared';
import { ArchiveBirthdayButton } from '@/components/archive-birthday-button';
import { EditBirthdayForm } from '@/components/birthday-form';
import {
  DetailsPage,
  DetailsSkeleton,
  NotFound,
  Property,
  TabTitle,
} from '@/components/details-page';
import { LoadError } from '@/components/load-error';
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
        title={
          <span className="font-semibold wrap-anywhere">{birthday.name}</span>
        }
        archiveButton={<ArchiveBirthdayButton birthday={birthday} />}
        properties={
          <>
            <Property name="Birthday">{formatBirthday(birthday)}</Property>
            <Property name="Next">{describeNext(birthday) ?? EMPTY}</Property>
          </>
        }
        times={birthday}
      >
        <EditBirthdayForm key={id} birthday={birthday} />
      </DetailsPage>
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
