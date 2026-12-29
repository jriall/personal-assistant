import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { cn } from '@/lib/utils';

/** A row that opens something. It lights up while it is pressed. */
export const RowPressable = ({
  className,
  ...props
}: ComponentProps<typeof Pressable>) => (
  <Pressable
    role="button"
    // Otherwise rows would flash whenever a finger starts to scroll the list.
    unstable_pressDelay={80}
    className={cn('active:bg-muted', className)}
    {...props}
  />
);
