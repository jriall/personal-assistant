import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { fadeIn, fadeOut, slide } from '@/lib/motion';

/** Fades an item out when it leaves a list, and in when it joins one. */
export const ListRow = ({
  isNew,
  canSlide = false,
  children,
}: {
  /** From `useNewIds`. Rows also appear when scrolled to, which is not new. */
  isNew: boolean;
  /** Leave out in a `FlatList`, which moves its own rows. */
  canSlide?: boolean;
  children: ReactNode;
}) => (
  <Animated.View
    entering={isNew ? fadeIn : undefined}
    exiting={fadeOut}
    layout={canSlide ? slide : undefined}
  >
    {children}
  </Animated.View>
);
