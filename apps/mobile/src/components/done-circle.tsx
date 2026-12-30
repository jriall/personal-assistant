import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { CircleCheckIcon, CircleIcon, CircleXIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** The circle fills with green, which then fades, and the tick grows into place. */
const tick = {
  animationName: {
    from: { transform: [{ scale: 0.8 }], backgroundColor: `${colors.green}80` },
    to: { transform: [{ scale: 1 }], backgroundColor: `${colors.green}00` },
  },
  animationDuration: 200,
  animationTimingFunction: 'ease-out',
} as const;

/** Finishes a task in a list, or opens it again. */
export function DoneCircle({
  title,
  state,
  disabled,
  className,
  onPress,
}: {
  title: string;
  state: 'open' | 'done' | 'not_doing';
  disabled: boolean;
  className?: string;
  onPress: () => void;
}) {
  // Otherwise every tick would move when a list of finished tasks opens.
  const [wasPressed, setWasPressed] = useState(false);
  const isMotionReduced = useReducedMotion();
  const isDone = state !== 'open';
  const Icon = {
    open: CircleIcon,
    done: CircleCheckIcon,
    not_doing: CircleXIcon,
  }[state];
  return (
    <Pressable
      role="checkbox"
      aria-checked={isDone}
      accessibilityLabel={`Done: ${title}`}
      disabled={disabled}
      className={cn('min-h-12 w-14 items-center', className)}
      onPress={() => {
        setWasPressed(true);
        // Follows the phone's own setting for touch feedback. Not every phone
        // can do it, which is no reason to report an error.
        if (!isDone) {
          performAndroidHapticsAsync(AndroidHaptics.Confirm).catch(
            () => undefined,
          );
        }
        onPress();
      }}
    >
      {({ pressed }) => (
        <View
          className={cn(
            'size-10 items-center justify-center rounded-full',
            pressed && 'bg-accent',
          )}
        >
          <Animated.View
            // Starts again if it is finished a second time.
            key={state}
            testID="done-icon"
            style={[
              { borderRadius: 12 },
              wasPressed && isDone && !isMotionReduced && tick,
            ]}
          >
            <Icon
              size={24}
              color={isDone ? colors.green : colors.mutedForeground}
            />
          </Animated.View>
        </View>
      )}
    </Pressable>
  );
}
