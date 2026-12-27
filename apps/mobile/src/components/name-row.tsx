import type { Area, Project } from '@personal-assistant/api-client';
import { LayersIcon } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { Place } from '@/components/place';
import { Text } from '@/components/ui/text';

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
  const router = useRouter();
  return (
    <Pressable
      role="button"
      accessibilityLabel={area ? `${item.name}, area ${area}` : item.name}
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
  );
}
