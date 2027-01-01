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

// The same in the web app's globals.css.
/** How far a picture comes down, as a part of how far the page has scrolled. */
const LAG = 0.4;
/** How visible it still is after this many pixels. */
const FADED = 0.3;
const FADE_DISTANCE = 260;

/** How far to scroll until a picture is out of sight, from where it ends. */
export const leavesAfter = (bottom: number) => bottom / (1 - LAG);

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
 * Comes down as the page scrolls up, and fades, while the text below goes over
 * it. It goes at the top of a `LaggingScrollView`, before the text, in something
 * that does not hide what leaves it.
 */
export function Lagging({ style, ...props }: ViewProps) {
  const offset = use(OffsetContext);
  const isMotionReduced = useReducedMotion();
  const height = useSharedValue(0);
  const moved = useAnimatedStyle(() => {
    const scrolled = isMotionReduced ? 0 : Math.max(offset?.get() ?? 0, 0);
    // Stops once it is out of sight.
    const left = Math.min(scrolled, height.get() / (1 - LAG));
    return {
      transform: [{ translateY: left * LAG }],
      opacity: interpolate(
        scrolled,
        [0, FADE_DISTANCE],
        [1, FADED],
        Extrapolation.CLAMP,
      ),
    };
  });
  return (
    <Animated.View
      // Otherwise Android fades each thing in it, and what is under another
      // shows through.
      needsOffscreenAlphaCompositing
      {...props}
      style={[style, moved]}
      onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
    />
  );
}
