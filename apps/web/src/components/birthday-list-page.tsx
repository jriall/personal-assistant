'use client';

import type { Birthday } from '@personal-assistant/api-client';
import {
  describeNext,
  EMPTY,
  formatBirthday,
} from '@personal-assistant/shared';
import { ArchiveButton } from '@/components/archive-button';
import { CreateBirthday, EditBirthday } from '@/components/birthday-form';
import { ItemTable, ListRow, type Column } from '@/components/item-table';
import { archiveTabs, ListPage } from '@/components/list-page';
import { useArchiveOrRestoreBirthday } from '@/hooks/use-birthday-mutations';
import { useListAddress } from '@/hooks/use-list-address';
import { listBirthdays } from '@/lib/api';

// Always the soonest first, so there is nothing to sort by.
const columns: Column<never>[] = [
  { label: 'Name' },
  { label: 'Birthday', width: 'w-48' },
  { label: 'Next', width: 'w-64' },
];

export function BirthdayListPage() {
  const address = useListAddress('/birthdays');
  const isArchived = address.get('view') === 'archived';
  const view = isArchived ? 'archived' : 'active';

  return (
    <ListPage
      title="Birthdays"
      createButton={<CreateBirthday />}
      tabs={archiveTabs(address, isArchived)}
    >
      <ItemTable
        key={view}
        name="birthdays"
        queryKey={['birthdays', { view }]}
        list={({ limit, offset }) => listBirthdays({ view, limit, offset })}
        columns={columns}
        actions="Edit or archive"
        empty={isArchived ? 'Nothing is archived.' : 'No birthdays yet.'}
      >
        {(birthday) => <BirthdayRow key={birthday.id} birthday={birthday} />}
      </ItemTable>
    </ListPage>
  );
}

/** Has no page of its own to open, unlike the rows of other lists. */
const BirthdayRow = ({ birthday }: { birthday: Birthday }) => (
  <ListRow
    cells={[
      <span key="name" className="font-medium wrap-anywhere">
        {birthday.name}
      </span>,
      formatBirthday(birthday),
      describeNext(birthday) ?? EMPTY,
    ]}
    actions={
      <>
        <EditBirthday birthday={birthday} />
        <ArchiveButton
          name={birthday.name}
          isArchived={birthday.archivedAt !== null}
          change={useArchiveOrRestoreBirthday(birthday)}
          isIcon
        />
      </>
    }
  />
);
