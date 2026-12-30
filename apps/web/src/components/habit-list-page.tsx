'use client';

import {
  countLabel,
  describeTarget,
  formatStreak,
} from '@personal-assistant/shared';
import type { Habit } from '@personal-assistant/api-client';
import { ArchiveIcon } from 'lucide-react';
import Link from 'next/link';
import { ArchiveButton } from '@/components/archive-button';
import { CreateHabit } from '@/components/habit-form';
import { HabitHistory } from '@/components/habit-history';
import { HabitTracker } from '@/components/habit-tracker';
import { ListPage, ListSkeleton } from '@/components/list-page';
import { LoadError } from '@/components/load-error';
import { Ship } from '@/components/ship';
import { useArchiveOrRestoreHabit } from '@/hooks/use-habit-mutations';
import { useHabits } from '@/hooks/use-habits';
import { useKeepFocus } from '@/hooks/use-keep-focus';
import { useListAddress } from '@/hooks/use-list-address';

export function HabitListPage() {
  const address = useListAddress('/habits');
  const view = address.get('view');
  const isArchived = view === 'archived';
  const isHistory = view === 'history';
  return (
    <ListPage
      title="Habits"
      createButton={<CreateHabit />}
      tabs={[
        {
          label: 'Tracker',
          address: address.withParam('view', null),
          isCurrent: !isArchived && !isHistory,
        },
        {
          label: 'History',
          address: address.withParam('view', 'history'),
          isCurrent: isHistory,
        },
        {
          label: 'Archived',
          address: address.withParam('view', 'archived'),
          isCurrent: isArchived,
          icon: ArchiveIcon,
          startsRight: true,
        },
      ]}
    >
      {isArchived ? (
        <ArchivedHabits />
      ) : isHistory ? (
        <HabitHistory />
      ) : (
        <HabitTracker />
      )}
    </ListPage>
  );
}

function ArchivedHabits() {
  const habits = useHabits('archived');
  const container = useKeepFocus(habits.data);
  if (!habits.data) {
    return habits.error ? (
      <LoadError title="Could not load your habits" queries={[habits]} />
    ) : (
      <ListSkeleton label="Loading habits" />
    );
  }
  return (
    <div {...container} className="animate-in outline-none fade-in-0">
      {habits.data.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-6 text-lg text-muted-foreground">
          <Ship />
          <p>Nothing is archived.</p>
        </div>
      ) : (
        <>
          <ul>
            {habits.data.map((habit) => (
              <ArchivedHabit key={habit.id} habit={habit} />
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            {`${countLabel(habits.data.length, 'habit')}. Archived habits keep their history and stop counting towards your consistency.`}
          </p>
        </>
      )}
    </div>
  );
}

const ArchivedHabit = ({ habit }: { habit: Habit }) => (
  <li className="flex min-h-15 items-center gap-4 border-b py-2">
    <span className="min-w-0 flex-1 leading-snug">
      <Link
        href={`/habits/${habit.id}`}
        prefetch={false}
        className="block rounded-sm wrap-anywhere underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:pt-3 pointer-coarse:pb-2.5"
      >
        {habit.name}
      </Link>
      <span className="block text-sm text-muted-foreground">
        {`${describeTarget(habit)}. Best streak: ${formatStreak(habit.progress.bestStreak, habit).toLowerCase()}.`}
      </span>
    </span>
    <ArchiveButton
      name={habit.name}
      isArchived
      change={useArchiveOrRestoreHabit(habit)}
      isIcon
    />
  </li>
);
