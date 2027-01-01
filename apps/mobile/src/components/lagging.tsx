import { createContext, use } from 'react';
import type { ScrollViewProps, ViewProps } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useScrollOffset,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { colors } from '@/lib/theme';

/** How much slower a picture leaves than the page. The same in the web app. */
const LAG = 0.6;

const OffsetContext = createContext<SharedValue<number> | undefined>(undefined);

/** A page whose picture at the top can leave more slowly than the rest. */
export function LaggingScrollView({
  children,
  ...props
}: Omit<ScrollViewProps, 'ref'>) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const offset = useSharedValue(0);
  useScrollOffset(ref, offset);
  return (
    <Animated.ScrollView {...props} ref={ref}>
      <OffsetContext value={offset}>{children}</OffsetContext>
    </Animated.ScrollView>
  );
}

/**
 * Moves down as the page scrolls up, so that what is below seems to slide over
 * it. It goes at the top of a
 * `LaggingScrollView`, in something that hides what leaves it.
 */
export function Lagging({ style, ...props }: ViewProps) {
  const offset = use(OffsetContext);
  const isMotionReduced = useReducedMotion();
  const height = useSharedValue(0);
  const moved = useAnimatedStyle(() => {
    // Stops once it is out of sight.
    const left = Math.min(Math.max(offset?.get() ?? 0, 0), height.get());
    return { transform: [{ translateY: isMotionReduced ? 0 : left * LAG }] };
  });
  return (
    <Animated.View
      {...props}
      style={[style, moved]}
      onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
    />
  );
}

/**
 * Goes after a `Lagging` picture that fades into the page, whose own faded edge
 * is hidden once it moves. Without this, the cut would show as a line.
 */
export function LaggingEdge({ testID }: { testID?: string }) {
  const offset = use(OffsetContext);
  const isMotionReduced = useReducedMotion();
  const height = useSharedValue(0);
  const shown = useAnimatedStyle(() => ({
    opacity: isMotionReduced
      ? 0
      : interpolate(
          offset?.get() ?? 0,
          // Before the picture has moved far enough for the cut to be seen.
          [0, Math.max(height.get(), 1) / 4],
          [0, 1],
          Extrapolation.CLAMP,
        ),
  }));
  return (
    <Animated.View
      testID={testID}
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '35%',
          pointerEvents: 'none',
          backgroundImage: `linear-gradient(to top, ${colors.background}, ${colors.background}00)`,
        },
        shown,
      ]}
      onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
    />
  );
}
