import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** A rating out of five, which what it is in says in words. Ochre everywhere. */
export const Stars = ({
  count,
  className,
}: {
  count: number;
  className?: string;
}) => (
  <Text aria-hidden className={cn('text-primary', className)}>
    {'★'.repeat(count)}
    <Text className={cn('text-star-empty', className)}>
      {'★'.repeat(5 - count)}
    </Text>
  </Text>
);
