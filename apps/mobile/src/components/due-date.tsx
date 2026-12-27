import { formatDate } from '@personal-assistant/shared';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** The due date of a task or project in a list. */
export const DueDate = ({
  date,
  isOverdue,
}: {
  date: string;
  isOverdue: boolean;
}) => (
  <Text
    className={cn(
      'text-sm text-muted-foreground',
      isOverdue && 'text-destructive',
    )}
  >
    {formatDate(date)}
    {isOverdue && (
      <Text className="text-sm font-medium text-destructive"> Overdue</Text>
    )}
  </Text>
);
