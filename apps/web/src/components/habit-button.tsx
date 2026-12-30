import type { Habit } from '@personal-assistant/api-client';
import { describePress } from '@personal-assistant/shared';
import { useState } from 'react';
import { useResumeHabit, useSetHabitDay } from '@/hooks/use-habit-mutations';
import { cn } from '@/lib/utils';

const RADIUS = 10;
const LENGTH = 2 * Math.PI * RADIUS;

/**
 * A ring that fills as the target is met. Pressing it does the habit once more
 * today, or undoes today once that is finished. It resumes one that is paused.
 */
export const HabitButton = ({
  habit,
  isSmall = false,
}: {
  habit: Habit;
  /** As large as the circle of a task, to line up with one. */
  isSmall?: boolean;
}) =>
  habit.pausedOn ? (
    <ResumeRing habit={habit} />
  ) : (
    <ProgressRing habit={habit} isSmall={isSmall} />
  );

function ProgressRing({ habit, isSmall }: { habit: Habit; isSmall: boolean }) {
  const save = useSetHabitDay(habit);
  const [wasPressed, setWasPressed] = useState(false);
  const { date, todayAmount, nextAmount, current } = habit.progress;
  const isMet = current.state === 'met';
  return (
    <Ring
      label={`${describePress(habit)}: ${habit.name}`}
      isPending={save.isPending}
      isSmall={isSmall}
      onPress={() => {
        setWasPressed(true);
        save.mutate({ date, amount: nextAmount, from: todayAmount });
      }}
    >
      <circle
        cx={12}
        cy={12}
        r={RADIUS}
        className={current.share > 0 ? 'stroke-border' : undefined}
      />
      <circle
        cx={12}
        cy={12}
        r={RADIUS}
        strokeDasharray={LENGTH}
        strokeDashoffset={LENGTH * (1 - current.share)}
        transform="rotate(-90 12 12)"
        className={cn(
          'stroke-pill-green transition-[stroke-dashoffset] duration-200 ease-out',
          // A line of no length can still show as a dot.
          current.share === 0 && 'opacity-0',
        )}
      />
      {/* Grey for what was done today towards a target that is not met yet. */}
      {(isMet || (todayAmount > 0 && current.period !== 'day')) && (
        <path
          d="m8 12.5 2.7 2.7L16 9.5"
          className={cn(
            isMet && 'stroke-pill-green',
            wasPressed && 'animate-in fade-in-0',
          )}
        />
      )}
    </Ring>
  );
}

function ResumeRing({ habit }: { habit: Habit }) {
  const resume = useResumeHabit(habit);
  return (
    <Ring
      label={`Resume: ${habit.name}`}
      isPending={resume.isPending}
      onPress={() => resume.mutate()}
    >
      <circle cx={12} cy={12} r={RADIUS} />
      <path d="M10 9v6M14 9v6" />
    </Ring>
  );
}

const Ring = ({
  label,
  isPending,
  isSmall = false,
  onPress,
  children,
}: {
  label: string;
  isPending: boolean;
  isSmall?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    // Disabling it would lose keyboard focus.
    aria-disabled={isPending}
    className={cn(
      'flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-[background-color,opacity] hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-disabled:opacity-60',
      isSmall && 'wide:w-8 wide:pointer-fine:h-8',
    )}
    onClick={() => !isPending && onPress()}
  >
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinejoin="round"
      className={isSmall ? 'size-5' : 'size-6'}
    >
      {children}
    </svg>
  </button>
);
