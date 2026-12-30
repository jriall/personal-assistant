import type { ComingUpDay } from '@personal-assistant/shared';
import { CakeIcon } from 'lucide-react';
import Link from 'next/link';
import { DoneButton } from '@/components/done-button';
import { EventRow } from '@/components/event-row';
import { HomeRow } from '@/components/home-row';
import { useSlideRows } from '@/hooks/use-slide-rows';

/** What the next days have in them. */
export function ComingUp({ days }: { days: ComingUpDay[] }) {
  const rows = useSlideRows<HTMLDivElement>(days, 'days');
  return (
    // Positioned, so that its days slide only when they move within it, and not
    // when something loads above.
    <div ref={rows} className="relative border-t">
      {days.map((day) => (
        <Day key={day.date} day={day} />
      ))}
    </div>
  );
}

function Day({
  day: { label, birthdays, events, tasks },
}: {
  day: ComingUpDay;
}) {
  const rows = useSlideRows<HTMLUListElement>(tasks, 'day');
  return (
    // Its rows slide within it, because it slides too.
    <div className="relative border-b pt-2 pb-1">
      <h3 className="text-sm/6 text-muted-foreground">{label}</h3>
      <ul ref={rows}>
        {/* Not links, because their pages are only for changing them. */}
        {birthdays.map(({ id, text }) => (
          <li key={id}>
            <HomeRow
              icon={
                <CakeIcon
                  aria-hidden
                  className="size-5 text-muted-foreground"
                />
              }
            >
              {text}
            </HomeRow>
          </li>
        ))}
        {events.map((event) => (
          <li key={event.id}>
            <EventRow event={event} />
          </li>
        ))}
        {tasks.map((task) => (
          <li key={task.id}>
            <HomeRow icon={<DoneButton task={task} />}>
              <Link
                href={`/tasks/${task.id}`}
                prefetch={false}
                // Reaches into the space around it, to be easy to tap.
                className="-my-1 py-1 underline-offset-4 hover:underline max-wide:-my-2.5 max-wide:py-2.5 pointer-coarse:-my-2.5 pointer-coarse:py-2.5"
              >
                {task.title}
              </Link>
            </HomeRow>
          </li>
        ))}
      </ul>
    </div>
  );
}
