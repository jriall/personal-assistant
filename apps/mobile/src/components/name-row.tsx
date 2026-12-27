import type { Area, Project } from '@personal-assistant/api-client';
import { LayersIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { Pressable } from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Place } from '@/components/place';
import { archiveLabel, SwipeRow } from '@/components/swipe-row';
import { Text } from '@/components/ui/text';
import { useItemChange } from '@/hooks/use-item-change';
import { archiveOrRestore } from '@/lib/item-changes';

/** A project or an area, which opens when tapped. */
export function NameRow({
  kind,
  item,
  area,
}: {
  kind: 'project' | 'area';
  item: Project | Area;
  /** The name of the area that a project is in. */
  area?: string | null;
}) {
  const { mutate, isPending } = useItemChange();
  const router = useRouter();
  const swipeable = useRef<SwipeableMethods>(null);
  const isArchived = item.archivedAt !== null;

  const archive = () => {
    if (isPending) return;
    mutate(archiveOrRestore(kind, item), {
      // Unless the item has left the list, the row returns to normal.
      onSettled: () => swipeable.current?.close(),
    });
  };

  return (
    <SwipeRow
      ref={swipeable}
      isArchived={isArchived}
      enabled={!isPending}
      onSwipe={archive}
    >
      <Pressable
        role="button"
        accessibilityLabel={area ? `${item.name}, area ${area}` : item.name}
        // Swiping is not possible with a screen reader.
        accessibilityActions={[
          { name: 'archive', label: archiveLabel(isArchived) },
        ]}
        onAccessibilityAction={archive}
        onPress={() =>
          router.navigate({
            pathname: kind === 'project' ? '/projects/[id]' : '/areas/[id]',
            params: { id: item.id },
          })
        }
        className="min-h-14 justify-center gap-1.5 border-b border-border bg-background p-4"
      >
        <Text className="font-medium">{item.name}</Text>
        {area && <Place icon={LayersIcon} name={area} />}
      </Pressable>
    </SwipeRow>
  );
}
