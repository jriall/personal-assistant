import { OctagonXIcon, Undo2Icon, XIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import type { ItemChange, Notice } from '@/lib/item-changes';
import { fadeIn, fadeOut } from '@/lib/motion';
import { colors } from '@/lib/theme';
import { hideToast, useToast } from '@/lib/toast';

const UNDO_DURATION = 5_000;
const MESSAGE_DURATION = 10_000;
/** Keeps a message above the + button. */
const ERROR_BOTTOM = 87;
/** Lines the Undo button up with the middle of the + button. */
const UNDO_BOTTOM = 20;

/** Shows the latest error, notice or way to undo, on top of every screen but above the tabs. */
export function Toaster() {
  const toast = useToast();

  useEffect(() => {
    if (!toast) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isCurrent = true;
    // Android lets people ask for more time to respond to messages.
    void AccessibilityInfo.getRecommendedTimeoutMillis(
      // Long enough to read the text and choose.
      'title' in toast || toast.notice ? MESSAGE_DURATION : UNDO_DURATION,
    ).then((duration) => {
      if (isCurrent) timer = setTimeout(hideToast, duration);
    });
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [toast]);

  if (!toast) return null;
  if ('title' in toast) return <ErrorMessage {...toast} />;
  return toast.notice ? (
    <NoticeMessage notice={toast.notice} undo={toast.undo} />
  ) : toast.undo ? (
    <UndoButton undo={toast.undo} />
  ) : null;
}

/** Sits beside the + button, in the space that lists leave at the bottom. */
function UndoButton({ undo }: { undo: ItemChange }) {
  const { mutate } = useItemChange();
  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: 16,
        bottom: UNDO_BOTTOM,
      }}
    >
      <Button
        variant="secondary"
        className="h-10 rounded-full border border-border px-4 shadow-lg"
        onPress={() => {
          hideToast();
          mutate(undo);
        }}
      >
        <Undo2Icon size={16} color={colors.foreground} />
        <Text>Undo</Text>
      </Button>
    </Animated.View>
  );
}

/** Says what the screen does not, in the same place as an error. */
function NoticeMessage({
  notice: { text, action },
  undo,
}: {
  notice: Notice;
  undo?: ItemChange;
}) {
  const { mutate } = useItemChange();
  const run = (change: ItemChange) => () => {
    hideToast();
    mutate(change);
  };
  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      accessibilityLiveRegion="polite"
      className="absolute inset-x-4 gap-2 rounded-xl border border-border bg-card py-2 pr-2 pl-4 shadow-lg"
      style={{ bottom: ERROR_BOTTOM }}
    >
      <View className="flex-row items-center gap-3">
        <Text className="flex-1 py-2 text-sm">{text}</Text>
        <Pressable
          role="button"
          accessibilityLabel="Close message"
          className="size-12 items-center justify-center rounded-full active:bg-accent"
          onPress={hideToast}
        >
          <XIcon size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>
      {(undo ?? action) && (
        <View className="flex-row flex-wrap gap-2 pb-1">
          {undo && (
            <Button variant="secondary" onPress={run(undo)}>
              <Undo2Icon size={16} color={colors.foreground} />
              <Text>Undo</Text>
            </Button>
          )}
          {action && (
            <Button variant="secondary" onPress={run(action.change)}>
              <Text>{action.label}</Text>
            </Button>
          )}
        </View>
      )}
    </Animated.View>
  );
}

function ErrorMessage({ title, reason }: { title: string; reason: string }) {
  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      role="alert"
      accessibilityLiveRegion="assertive"
      className="absolute inset-x-4 flex-row items-center gap-3 rounded-xl border border-border bg-card py-2 pr-2 pl-4 shadow-lg"
      style={{ bottom: ERROR_BOTTOM }}
    >
      <OctagonXIcon size={18} color={colors.destructive} />
      <View className="flex-1 py-2">
        <Text className="text-sm font-medium">{title}</Text>
        <Text className="text-sm text-muted-foreground">{reason}</Text>
      </View>
      <Pressable
        role="button"
        accessibilityLabel="Close message"
        className="size-12 items-center justify-center rounded-full active:bg-accent"
        onPress={hideToast}
      >
        <XIcon size={18} color={colors.mutedForeground} />
      </Pressable>
    </Animated.View>
  );
}
