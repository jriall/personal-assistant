import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { easeOut } from '@/lib/motion';
import { colors } from '@/lib/theme';

const OPENING = 250;
/** Short, because nothing behind it can be tapped until it has gone. */
const CLOSING = 150;

type Content = {
  title: string;
  /** A button beside the title, such as Done. */
  action?: ReactNode;
  children: ReactNode;
};
type Props = Content & { isOpen: boolean; onClose: () => void };

/** A panel that covers the bottom of the screen, for making one choice. */
export function Sheet({ title, action, isOpen, onClose, children }: Props) {
  const isMotionReduced = useReducedMotion();
  // It stays until it has slid away, with what it showed when it was open.
  const [isPresent, setIsPresent] = useState(isOpen);
  const [shown, setShown] = useState<Content>({ title, action, children });
  if (isOpen && !isPresent) setIsPresent(true);
  const hasChanged =
    shown.title !== title ||
    shown.action !== action ||
    shown.children !== children;
  if (isOpen && hasChanged) setShown({ title, action, children });

  // A timer, and not the end of the animation, because a sheet that never went
  // away would leave the app unable to be used.
  useEffect(() => {
    if (isOpen) return;
    const timer = setTimeout(
      () => setIsPresent(false),
      isMotionReduced ? 0 : CLOSING,
    );
    return () => clearTimeout(timer);
  }, [isOpen, isMotionReduced]);

  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      visible={isOpen || isPresent}
      // Called by Android's back gesture.
      onRequestClose={onClose}
    >
      <Panel {...shown} isOpen={isOpen} onClose={onClose} />
    </Modal>
  );
}

function Panel({ title, action, isOpen, onClose, children }: Props) {
  const insets = useSafeAreaInsets();
  // Unknown until it has been laid out, and hidden until then.
  const [height, setHeight] = useState(0);
  const isShown = isOpen && height > 0;
  // From 0 when it is closed to 1 when it is open.
  const progress = useSharedValue(0);
  useEffect(() => {
    // Follows the phone's reduced motion setting by itself.
    progress.set(
      withTiming(isShown ? 1 : 0, {
        duration: isShown ? OPENING : CLOSING,
        easing: easeOut,
      }),
    );
  }, [isShown, progress]);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panel = useAnimatedStyle(() => ({
    opacity: height > 0 ? 1 : 0,
    transform: [{ translateY: (1 - progress.get()) * height }],
  }));

  return (
    // Tapping a choice again while it closes would make it twice.
    <View className="flex-1" pointerEvents={isOpen ? 'auto' : 'none'}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
          },
          backdrop,
        ]}
      />
      <Pressable
        role="button"
        accessibilityLabel="Close"
        className="flex-1"
        onPress={onClose}
      />
      <Animated.View
        style={[{ maxHeight: '80%' }, panel]}
        onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
      >
        <View
          className="shrink rounded-t-xl bg-card pt-4"
          style={{ paddingBottom: insets.bottom + 8 }}
        >
          <View className="flex-row items-center gap-3 pr-3 pb-2 pl-6">
            <Text role="heading" className="flex-1 text-lg font-semibold">
              {title}
            </Text>
            {action}
          </View>
          <ScrollView className="shrink">{children}</ScrollView>
        </View>
      </Animated.View>
    </View>
  );
}

/** One of the actions that a sheet offers. */
export const SheetButton = ({
  icon: Icon,
  label,
  description,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  /** What it does, if the label is not enough. */
  description?: string;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={label}
    accessibilityHint={description}
    className="min-h-14 flex-row items-center gap-4 px-6 py-2 active:bg-accent"
    onPress={onPress}
  >
    <Icon size={22} color={colors.mutedForeground} />
    <View className="shrink">
      <Text>{label}</Text>
      {description && (
        <Text className="text-sm text-muted-foreground">{description}</Text>
      )}
    </View>
  </Pressable>
);
