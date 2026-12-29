import Animated, { useReducedMotion } from 'react-native-reanimated';
import { cn } from '@/lib/utils';

/** Keeps the place of something that is loading. */
export function Skeleton({ className }: { className: string }) {
  const isMotionReduced = useReducedMotion();
  return (
    <Animated.View
      className={cn('rounded-md bg-muted', className)}
      style={
        !isMotionReduced && {
          animationName: { from: { opacity: 1 }, to: { opacity: 0.5 } },
          animationDuration: 1000,
          animationIterationCount: 'infinite',
          animationDirection: 'alternate',
          animationTimingFunction: 'ease-in-out',
        }
      }
    />
  );
}
