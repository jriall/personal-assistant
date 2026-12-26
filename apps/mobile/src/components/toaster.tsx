import { CircleCheckIcon, OctagonXIcon, XIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTaskChange } from '@/hooks/use-task-change';
import { colors } from '@/lib/theme';
import { hideToast, useToast } from '@/lib/toast';

const DURATION = 5_000;
const ERROR_DURATION = 10_000;
/** Keeps it above the bottom bar and the + button. */
const BOTTOM = 136;

/** Shows the latest toast on top of every screen. */
export function Toaster() {
  const toast = useToast();
  const { mutate } = useTaskChange();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isCurrent = true;
    // Android lets people ask for more time to respond to messages.
    void AccessibilityInfo.getRecommendedTimeoutMillis(
      toast.reason ? ERROR_DURATION : DURATION,
    ).then((duration) => {
      if (isCurrent) timer = setTimeout(hideToast, duration);
    });
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [toast]);

  if (!toast) return null;
  const { title, reason, undo } = toast;
  return (
    <View
      role="alert"
      accessibilityLiveRegion={reason ? 'assertive' : 'polite'}
      className="absolute inset-x-4 flex-row items-center gap-3 rounded-xl border border-border bg-card py-2 pr-2 pl-4 shadow-lg"
      style={{ bottom: insets.bottom + BOTTOM }}
    >
      {reason ? (
        <OctagonXIcon size={18} color={colors.destructive} />
      ) : (
        <CircleCheckIcon size={18} color={colors.green} />
      )}
      <View className="flex-1 py-2">
        <Text className="text-sm font-medium">{title}</Text>
        {reason && (
          <Text className="text-sm text-muted-foreground">{reason}</Text>
        )}
      </View>
      {undo && (
        <Button
          variant="outline"
          onPress={() => {
            hideToast();
            mutate(undo);
          }}
        >
          <Text>Undo</Text>
        </Button>
      )}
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
