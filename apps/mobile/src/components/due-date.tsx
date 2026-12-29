import { formatDate, type Due } from '@personal-assistant/shared';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const urgencyColors = {
  overdue: 'text-destructive',
  today: 'text-pill-amber',
};

/** The due date of a task or project in a list. */
export const DueDate = ({ due: { label, urgency } }: { due: Due }) => (
  <Text
    className={cn(
      'text-sm text-muted-foreground',
      urgency && ['font-medium', urgencyColors[urgency]],
    )}
  >
    {label}
  </Text>
);

/** The date itself as well, where there is room. */
export const FullDueDate = ({
  due: { date, label, urgency },
}: {
  due: Due;
}) => (
  <Text>
    {formatDate(date)}
    {urgency && (
      <Text className={cn('font-medium', urgencyColors[urgency])}>
        {`  ${label}`}
      </Text>
    )}
  </Text>
);
