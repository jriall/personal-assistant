'use client';

import type { Birthday } from '@personal-assistant/api-client';
import {
  describeNext,
  EMPTY,
  formatBirthday,
} from '@personal-assistant/shared';
import { ArchiveButton } from '@/components/archive-button';
import { CreateBirthday, EditBirthday } from '@/components/birthday-form';
import { ItemTable, type Column } from '@/components/item-table';
import { archiveTabs, ListPage } from '@/components/list-page';
import { TableCell, TableRow } from '@/components/ui/table';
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
  <TableRow className="hover:bg-muted">
    <TableCell className="py-3 text-base whitespace-normal">
      {birthday.name}
    </TableCell>
    <TableCell className="py-3">{formatBirthday(birthday)}</TableCell>
    <TableCell className="py-3">{describeNext(birthday) ?? EMPTY}</TableCell>
    <TableCell>
      <div className="flex items-center justify-end gap-1">
        <EditBirthday birthday={birthday} />
        <ArchiveButton
          name={birthday.name}
          isArchived={birthday.archivedAt !== null}
          change={useArchiveOrRestoreBirthday(birthday)}
          isIcon
        />
      </div>
    </TableCell>
  </TableRow>
);
