import type { Notification } from '@personal-assistant/api-client';
import { ChevronDownIcon, ChevronUpIcon, XIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  useAddNotificationTask,
  useDismissNotifications,
  useIsDismissing,
  useNotifications,
} from '@/hooks/use-notifications';
import { fadeIn, fadeOut, slide } from '@/lib/motion';
import { colors } from '@/lib/theme';
import { showFailure } from '@/lib/toast';
import { cn } from '@/lib/utils';

/** The edges of the cards behind the first, the nearest first. */
const EDGES = ['mx-2', 'mx-4'];

/** Opens another app, or the browser on a phone that does not have it. */
const openLink = (url: string, onOpened: () => void) =>
  void Linking.openURL(url).then(onOpened, (error: Error) =>
    showFailure({ verb: 'open', item: 'link' }, error),
  );

/** Notifications, as a stack of cards that expands to show them all. */
export function NotificationStack() {
  const { notifications, canChange } = useNotifications();
  const { mutate: addTask } = useAddNotificationTask();
  const { mutate: dismiss } = useDismissNotifications();
  const isDismissing = useIsDismissing();
  const [wasExpanded, setIsExpanded] = useState(false);
  const count = notifications.length;
  const isExpanded = wasExpanded && count > 1;
  // Otherwise the next ones to arrive would already be expanded.
  if (wasExpanded && count < 2 && !isDismissing) setIsExpanded(false);

  if (count === 0) return null;
  const shown = isExpanded ? notifications : notifications.slice(0, 1);
  return (
    // Those that are there when the screen opens do not move.
    <LayoutAnimationConfig skipEntering>
      <View role="region" aria-label="Alerts" className="gap-2 px-4 py-3">
        {isExpanded && (
          <Animated.View
            entering={fadeIn}
            exiting={fadeOut}
            className="flex-row flex-wrap justify-end gap-2"
          >
            {canChange && (
              <Button
                variant="ghost"
                onPress={() => dismiss(notifications.map(({ id }) => id))}
              >
                <Text>Dismiss all</Text>
              </Button>
            )}
            <Button
              variant="ghost"
              aria-expanded
              onPress={() => setIsExpanded(false)}
            >
              <Text>Show less</Text>
              <ChevronUpIcon size={16} color={colors.foreground} />
            </Button>
          </Animated.View>
        )}
        <Animated.View layout={slide}>
          <View className="gap-2">
            {shown.map((notification) => (
              <Card
                key={notification.id}
                notification={notification}
                count={isExpanded ? 1 : count}
                onExpand={() => setIsExpanded(true)}
                onAddTask={
                  canChange ? () => addTask([notification.id]) : undefined
                }
                onDismiss={
                  canChange ? () => dismiss([notification.id]) : undefined
                }
              />
            ))}
          </View>
          {!isExpanded &&
            EDGES.slice(0, count - 1).map((margin) => (
              <Animated.View
                entering={fadeIn}
                layout={slide}
                key={margin}
                testID="card-edge"
                className={cn(
                  'h-2 rounded-b-xl border border-t-0 border-border bg-card',
                  margin,
                )}
              />
            ))}
        </Animated.View>
      </View>
    </LayoutAnimationConfig>
  );
}

function Card({
  notification: { emoji, text, taskTitle, link },
  count,
  onExpand,
  onAddTask,
  onDismiss,
}: {
  notification: Notification;
  /** How many the card stands for. More than one can be expanded. */
  count: number;
  onExpand: () => void;
  /** Leave out if its task cannot be added. */
  onAddTask?: () => void;
  /** Leave out if it cannot be dismissed. */
  onDismiss?: () => void;
}) {
  const content = (
    <>
      <Text aria-hidden className="text-xl">
        {emoji}
      </Text>
      <Text className="flex-1">{text}</Text>
    </>
  );
  const className = 'min-h-14 flex-row items-center gap-3 py-3 pr-3 pl-4';
  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      layout={slide}
      className="flex-row items-center rounded-xl border border-border bg-card"
    >
      <View className="flex-1">
        {count > 1 ? (
          <Pressable
            role="button"
            accessibilityLabel={`${text}. Show all ${count}`}
            aria-expanded={false}
            className={className}
            onPress={onExpand}
          >
            {content}
            <Text className="text-sm text-muted-foreground">{count}</Text>
            <ChevronDownIcon size={18} color={colors.mutedForeground} />
          </Pressable>
        ) : (
          <View className={className}>{content}</View>
        )}
        {/* Not inside what can be pressed, where TalkBack would not find it. */}
        {taskTitle && onAddTask && (
          <Button
            variant="secondary"
            accessibilityLabel={`Add task: ${taskTitle}`}
            // In line with the text above it.
            className="mb-3 ml-13 self-start"
            onPress={onAddTask}
          >
            <Text>Add task</Text>
          </Button>
        )}
        {link?.url.startsWith('https://') && onDismiss && (
          <Button
            variant="secondary"
            role="link"
            className="mb-3 ml-13 self-start"
            // What it says is out of date once the user has been there.
            onPress={() => openLink(link.url, onDismiss)}
          >
            <Text>{link.label}</Text>
          </Button>
        )}
      </View>
      {onDismiss && (
        <Pressable
          role="button"
          accessibilityLabel={`Dismiss: ${text}`}
          className="size-12 items-center justify-center rounded-full active:bg-accent"
          onPress={onDismiss}
        >
          <XIcon size={18} color={colors.mutedForeground} />
        </Pressable>
      )}
    </Animated.View>
  );
}
