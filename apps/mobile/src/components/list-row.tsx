import type { ReactNode } from 'react';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';

// Both follow the phone's reduced motion setting by themselves.
/** Slides what is left into place after an item leaves a list. */
export const slide = LinearTransition.duration(200);
const fade = FadeOut.duration(150);

/** Fades an item out when it leaves a list. */
export const ListRow = ({
  canSlide = false,
  children,
}: {
  /** Leave out in a `FlatList`, which moves its own rows. */
  canSlide?: boolean;
  children: ReactNode;
}) => (
  <Animated.View exiting={fade} layout={canSlide ? slide : undefined}>
    {children}
  </Animated.View>
);
