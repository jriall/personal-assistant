import { View } from 'react-native';
import { cn } from '@/lib/utils';

/** Whose calendar an event is in. The row's label says it in words. */
export const CalendarDot = ({ isOwn }: { isOwn: boolean }) => (
  <View
    className={cn(
      'size-2.5 rounded-full',
      isOwn ? 'bg-calendar-own' : 'bg-calendar-shared',
    )}
  />
);
