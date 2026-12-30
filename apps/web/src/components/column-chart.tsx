import { useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

type Column = {
  key: string;
  /** From 0 to 1 of the chart's height. Null leaves a gap. */
  height: number | null;
  /** Lighter for what fell short. */
  isStrong: boolean;
  value: string;
  label: string;
};

/**
 * Columns over time. The line above says what one of them is: the last, until
 * another is pointed at, tapped, or reached with the arrow keys.
 */
export function ColumnChart({
  title,
  columns,
  ticks = [],
  target,
  first,
  last,
}: {
  title: string;
  columns: Column[];
  /** Lines behind the columns, with labels on the left. */
  ticks?: { height: number; label: string }[];
  /** A dashed line over the columns, with its label on the right. */
  target?: { height: number; label: string };
  first: string;
  last: string;
}) {
  const [chosenKey, setChosenKey] = useState<string>();
  const found = columns.findIndex(({ key }) => key === chosenKey);
  const index = found === -1 ? columns.length - 1 : found;
  const chosen = columns[index];

  function move(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const next = step && columns[index + step];
    if (!next) return;
    event.preventDefault();
    setChosenKey(next.key);
  }

  return (
    <section aria-label={title}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p aria-live="polite" className="mb-6 flex flex-wrap gap-x-2 text-sm">
        <span className="font-medium">{chosen?.value}</span>
        <span className="text-muted-foreground">{chosen?.label}</span>
      </p>
      <div className={cn(ticks.length > 0 && 'pl-11', target && 'pr-22')}>
        <div
          role="group"
          aria-label={`${title}. Use the arrow keys to read each one.`}
          tabIndex={0}
          className="relative flex h-45 items-end border-b border-input outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onKeyDown={move}
          // Lifting a finger leaves too, but what was tapped should stay.
          onPointerLeave={({ pointerType }) =>
            pointerType !== 'touch' && setChosenKey(undefined)
          }
        >
          {ticks.map(({ height, label }) => (
            <span
              key={label}
              aria-hidden
              className={cn(
                'absolute inset-x-0',
                // The line at the bottom is already there.
                height > 0 && 'border-t border-muted',
              )}
              style={{ bottom: `${height * 100}%` }}
            >
              <span className="absolute right-full -translate-y-1/2 pr-2 text-[0.8rem] text-muted-foreground">
                {label}
              </span>
            </span>
          ))}
          {columns.map((column) => (
            <span
              key={column.key}
              aria-hidden
              // All of the space above it can be pointed at too.
              className="relative flex h-full flex-1 items-end justify-center px-px"
              onPointerEnter={() => setChosenKey(column.key)}
              onPointerDown={() => setChosenKey(column.key)}
            >
              <span
                className={cn(
                  'w-full max-w-6 rounded-t-sm transition-[filter]',
                  column.isStrong ? 'bg-pill-green' : 'bg-level-2',
                  column.key === chosenKey && 'brightness-125',
                )}
                style={{ height: `${(column.height ?? 0) * 100}%` }}
              />
            </span>
          ))}
          {target && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground"
              style={{ bottom: `${target.height * 100}%` }}
            >
              <span className="absolute left-full w-22 -translate-y-1/2 pl-2 text-[0.8rem] leading-tight wrap-anywhere">
                Target
                <br />
                {target.label}
              </span>
            </span>
          )}
        </div>
        <div
          aria-hidden
          className="flex justify-between pt-1.5 text-[0.8rem] text-muted-foreground"
        >
          <span>{first}</span>
          <span>{last}</span>
        </div>
      </div>
    </section>
  );
}
