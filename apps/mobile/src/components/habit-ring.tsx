import type { Habit } from '@personal-assistant/api-client';
import { describePress } from '@personal-assistant/shared';
import { CheckIcon, PauseIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Circle, Svg } from 'react-native-svg';
import { useItemChange } from '@/hooks/use-item-change';
import { useSetHabitDay } from '@/hooks/use-set-habit-day';
import { resume } from '@/lib/habit-changes';
import { easeOut, fadeIn } from '@/lib/motion';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const RADIUS = 10;
const LENGTH = 2 * Math.PI * RADIUS;
const circle = { cx: 12, cy: 12, r: RADIUS, strokeWidth: 2.2, fill: 'none' };

/**
 * A ring that fills as the target is met. Pressing it does the habit once more
 * today, or undoes today once that is finished. It resumes one that is paused.
 */
export const HabitRing = ({
  habit,
  canRecord,
}: {
  habit: Habit;
  /** From `useLoadedToday`. */
  canRecord: boolean;
}) =>
  habit.pausedOn ? (
    <ResumeRing habit={habit} />
  ) : (
    <ProgressRing habit={habit} canRecord={canRecord} />
  );

function ProgressRing({
  habit,
  canRecord,
}: {
  habit: Habit;
  canRecord: boolean;
}) {
  const { set, isPending } = useSetHabitDay(habit);
  // Otherwise every tick would fade in when the screen opens.
  const [wasPressed, setWasPressed] = useState(false);
  const { date, todayAmount, nextAmount, current } = habit.progress;
  const isMet = current.state === 'met';
  return (
    <Ring
      label={`${describePress(habit)}: ${habit.name}`}
      isPending={isPending}
      disabled={!canRecord}
      onPress={() => {
        setWasPressed(true);
        set({ date, amount: nextAmount, from: todayAmount });
      }}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Circle
          {...circle}
          stroke={current.share > 0 ? colors.border : colors.mutedForeground}
        />
        <Progress share={current.share} />
      </Svg>
      {/* Grey for what was done today towards a target that is not met yet. */}
      {(isMet || (todayAmount > 0 && current.period !== 'day')) && (
        <Animated.View
          testID="habit-tick"
          entering={wasPressed ? fadeIn : undefined}
          style={{ position: 'absolute' }}
        >
          <CheckIcon
            size={14}
            strokeWidth={3}
            color={isMet ? colors.green : colors.mutedForeground}
          />
        </Animated.View>
      )}
    </Ring>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Progress({ share }: { share: number }) {
  const drawn = useSharedValue(share);
  useEffect(() => {
    // Follows the phone's reduced motion setting by itself.
    drawn.set(withTiming(share, { duration: 200, easing: easeOut }));
  }, [drawn, share]);
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: LENGTH * (1 - drawn.get()),
    // A line of no length can still show as a dot.
    strokeOpacity: drawn.get() === 0 ? 0 : 1,
  }));
  return (
    <AnimatedCircle
      {...circle}
      stroke={colors.green}
      strokeDasharray={[LENGTH]}
      // Starts at the top.
      transform="rotate(-90 12 12)"
      animatedProps={animatedProps}
    />
  );
}

function ResumeRing({ habit }: { habit: Habit }) {
  const { mutate, isPending } = useItemChange();
  return (
    <Ring
      label={`Resume: ${habit.name}`}
      isPending={isPending}
      onPress={() => mutate(resume(habit.id))}
    >
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Circle {...circle} stroke={colors.mutedForeground} />
      </Svg>
      <View className="absolute">
        <PauseIcon size={12} color={colors.mutedForeground} />
      </View>
    </Ring>
  );
}

/** As large as the circle of a task, to line up with one. */
const Ring = ({
  label,
  isPending,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  isPending: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    disabled={disabled || isPending}
    className={cn('min-h-12 w-14 items-center', isPending && 'opacity-60')}
    onPress={onPress}
  >
    {({ pressed }) => (
      <View
        className={cn(
          'size-10 items-center justify-center rounded-full',
          pressed && 'bg-accent',
        )}
      >
        {children}
      </View>
    )}
  </Pressable>
);
