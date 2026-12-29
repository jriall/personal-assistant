import { formatDate, type Due } from '@personal-assistant/shared';
import { cn } from '@/lib/utils';

const colors = { overdue: 'text-destructive', today: 'text-pill-amber' };

/** When something is due. The colour only repeats what the words say. */
export function DueDate({
  due: { date, label, urgency },
  isFull,
}: {
  due: Due;
  /** Also shows the date itself when it is late, where there is room. */
  isFull?: boolean;
}) {
  const color = urgency && colors[urgency];
  if (!isFull) {
    return (
      <span
        title={formatDate(date)}
        className={cn('whitespace-nowrap', color && ['font-medium', color])}
      >
        {label}
      </span>
    );
  }
  return (
    <span className="whitespace-nowrap">
      {formatDate(date)}
      {urgency && (
        <span className={cn('ml-2 font-medium', color)}>{label}</span>
      )}
    </span>
  );
}
