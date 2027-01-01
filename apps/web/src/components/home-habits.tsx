import type { Habit } from '@personal-assistant/api-client';
import { describeHabitToday } from '@personal-assistant/shared';
import Link from 'next/link';
import { HabitButton } from '@/components/habit-button';
import { cn } from '@/lib/utils';

/** Habits to do once more or open, with what is running out of time noted. */
export const HomeHabits = ({ habits }: { habits: Habit[] }) => (
  <ul className="border-t">
    {habits.map((habit) => (
      <HabitRow key={habit.id} habit={habit} />
    ))}
  </ul>
);

function HabitRow({ habit }: { habit: Habit }) {
  const { isDoneToday, isUrgent, note, progress, spokenProgress } =
    describeHabitToday(habit);
  return (
    <li className="flex min-h-14 items-center gap-2 border-b">
      <HabitButton habit={habit} isSmall />
      <Link
        href={`/habits/${habit.id}`}
        // One for every row would be a lot of requests.
        prefetch={false}
        className="group flex min-w-0 flex-1 flex-col py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      >
        <span
          className={cn(
            'min-w-0 wrap-anywhere underline-offset-4 group-hover:underline',
            isDoneToday && 'text-muted-foreground',
          )}
        >
          {habit.name}
        </span>
        <span className="flex flex-wrap gap-x-4 text-sm text-muted-foreground sm:justify-end">
          {note && (
            <span className={isUrgent ? 'text-pill-amber' : undefined}>
              {note}
            </span>
          )}
          {spokenProgress && (
            <span className={progress ? undefined : 'sr-only'}>
              {spokenProgress}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
