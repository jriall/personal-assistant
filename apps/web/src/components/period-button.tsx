import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shows the week or month before or after the one on the page. */
export function PeriodButton({
  to,
  period,
  isDisabled,
  onPress,
}: {
  to: 'previous' | 'next';
  period: 'week' | 'month';
  isDisabled: boolean;
  onPress: () => void;
}) {
  const label = `${to === 'next' ? 'Next' : 'Previous'} ${period}`;
  const Icon = to === 'next' ? ChevronRightIcon : ChevronLeftIcon;
  return (
    <Button
      variant="ghost"
      className="size-11 aria-disabled:opacity-35"
      aria-label={label}
      title={label}
      // Disabling it would lose keyboard focus.
      aria-disabled={isDisabled}
      onClick={() => !isDisabled && onPress()}
    >
      <Icon className="size-5" />
    </Button>
  );
}
