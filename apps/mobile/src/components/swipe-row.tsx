import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react-native';
import type { ReactNode, Ref } from 'react';
import { View } from 'react-native';
import Swipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';
import { cn } from '@/lib/utils';

export const archiveLabel = (isArchived: boolean) =>
  isArchived ? 'Restore' : 'Archive';

/**
 * A row that is swiped left to archive or restore it. It stays open until
 * closed with `ref`. Give its content an action too, for screen readers.
 */
export const SwipeRow = ({
  ref,
  isArchived,
  enabled,
  onSwipe,
  children,
}: {
  ref: Ref<SwipeableMethods>;
  isArchived: boolean;
  enabled: boolean;
  onSwipe: () => void;
  children: ReactNode;
}) => (
  <Swipeable
    ref={ref}
    enabled={enabled}
    overshootRight={false}
    rightThreshold={96}
    renderRightActions={() => <SwipeBackground isArchived={isArchived} />}
    onSwipeableWillOpen={onSwipe}
  >
    {children}
  </Swipeable>
);

/** Shows through as the row is swiped away. */
function SwipeBackground({ isArchived }: { isArchived: boolean }) {
  const Icon = isArchived ? ArchiveRestoreIcon : ArchiveIcon;
  return (
    <View
      // The row has an action with the same name.
      importantForAccessibility="no-hide-descendants"
      className={cn(
        'flex-1 flex-row items-center justify-end gap-2 px-6',
        isArchived ? 'bg-ring' : 'bg-destructive',
      )}
    >
      <Text className="font-medium text-card">{archiveLabel(isArchived)}</Text>
      <Icon size={20} color={colors.card} />
    </View>
  );
}
