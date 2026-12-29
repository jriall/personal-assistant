import { useState, type ComponentProps } from 'react';
import { Pressable } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Something to press that stands on its own, and shrinks slightly meanwhile. */
export function ShrinkingPressable({
  onPressIn,
  onPressOut,
  ...props
}: Omit<ComponentProps<typeof Pressable>, 'style'>) {
  const [isPressed, setIsPressed] = useState(false);
  const isMotionReduced = useReducedMotion();
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        setIsPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setIsPressed(false);
        onPressOut?.(event);
      }}
      style={{
        transform: [{ scale: isPressed && !isMotionReduced ? 0.97 : 1 }],
        transitionProperty: 'transform',
        transitionDuration: isMotionReduced ? 0 : 100,
        transitionTimingFunction: 'ease-out',
      }}
    />
  );
}
