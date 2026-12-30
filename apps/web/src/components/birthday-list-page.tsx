'use client';

import type { Birthday, BirthdaySort } from '@personal-assistant/api-client';
import {
  describeNext,
  EMPTY,
  formatBirthday,
} from '@personal-assistant/shared';
import { ArchiveBirthdayButton } from '@/components/archive-birthday-button';
import { CreateBirthday } from '@/components/birthday-form';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import { archiveTabs, ListPage } from '@/components/list-page';
import { useListAddress } from '@/hooks/use-list-address';
import { listBirthdays } from '@/lib/api';

const columns: Column<BirthdaySort>[] = [
  { label: 'Name', sortKey: 'name' },
  { label: 'Birthday', sortKey: 'date', width: 'w-48' },
  { label: 'Next', sortKey: 'nextDate', width: 'w-64' },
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
        list={(options) => listBirthdays({ view, ...options })}
        columns={columns}
        empty={isArchived ? 'Nothing is archived.' : 'No birthdays yet.'}
      >
        {(birthday) => <BirthdayRow key={birthday.id} birthday={birthday} />}
      </ItemTable>
    </ListPage>
  );
}

const BirthdayRow = ({ birthday }: { birthday: Birthday }) => (
  <ItemRow
    name={birthday.name}
    description={null}
    address={`/birthdays/${birthday.id}`}
    cells={[
      <span key="name" className="font-medium wrap-anywhere">
        {birthday.name}
      </span>,
      formatBirthday(birthday),
      describeNext(birthday) ?? EMPTY,
    ]}
    archiveButton={<ArchiveBirthdayButton birthday={birthday} isIcon />}
  />
);
