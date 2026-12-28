import { OctagonXIcon, Undo2Icon, XIcon } from 'lucide-react-native';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import type { ItemChange } from '@/lib/item-changes';
import { colors } from '@/lib/theme';
import { hideToast, useToast } from '@/lib/toast';

const UNDO_DURATION = 5_000;
const ERROR_DURATION = 10_000;
/** Keeps an error above the bottom bar and the + button. */
const ERROR_BOTTOM = 136;
/** Lines the Undo button up with the middle of the + button. */
const UNDO_BOTTOM = 20;
const TAB_BAR_HEIGHT = 49;

/** Shows the latest error, or a way to undo, on top of every screen. */
export function Toaster() {
  const toast = useToast();

  useEffect(() => {
    if (!toast) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isCurrent = true;
    // Android lets people ask for more time to respond to messages.
    void AccessibilityInfo.getRecommendedTimeoutMillis(
      'undo' in toast ? UNDO_DURATION : ERROR_DURATION,
    ).then((duration) => {
      if (isCurrent) timer = setTimeout(hideToast, duration);
    });
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [toast]);

  if (!toast) return null;
  return 'undo' in toast ? (
    <UndoButton undo={toast.undo} />
  ) : (
    <ErrorMessage {...toast} />
  );
}

/** Sits beside the + button, in the space that lists leave at the bottom. */
function UndoButton({ undo }: { undo: ItemChange }) {
  const { mutate } = useItemChange();
  const insets = useSafeAreaInsets();
  const hasTabBar = useSegments()[0] === '(tabs)';
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: 16,
        bottom: insets.bottom + UNDO_BOTTOM + (hasTabBar ? TAB_BAR_HEIGHT : 0),
      }}
    >
      <Button
        variant="outline"
        className="rounded-full shadow-lg"
        onPress={() => {
          hideToast();
          mutate(undo);
        }}
      >
        <Undo2Icon size={18} color={colors.foreground} />
        <Text>Undo</Text>
      </Button>
    </Animated.View>
  );
}

function ErrorMessage({ title, reason }: { title: string; reason: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      role="alert"
      accessibilityLiveRegion="assertive"
      className="absolute inset-x-4 flex-row items-center gap-3 rounded-xl border border-border bg-card py-2 pr-2 pl-4 shadow-lg"
      style={{ bottom: insets.bottom + ERROR_BOTTOM }}
    >
      <OctagonXIcon size={18} color={colors.destructive} />
      <View className="flex-1 py-2">
        <Text className="text-sm font-medium">{title}</Text>
        <Text className="text-sm text-muted-foreground">{reason}</Text>
      </View>
      <Pressable
        role="button"
        accessibilityLabel="Close message"
        className="size-12 items-center justify-center"
        onPress={hideToast}
      >
        <XIcon size={18} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}
