import type { Area } from '@personal-assistant/api-client';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { Text } from '@/components/ui/text';

/** An area, which opens when tapped. */
export function AreaRow({ area }: { area: Area }) {
  const router = useRouter();
  return (
    <Pressable
      role="button"
      accessibilityLabel={area.name}
      onPress={() =>
        router.navigate({ pathname: '/areas/[id]', params: { id: area.id } })
      }
      className="min-h-14 justify-center border-b border-border bg-background p-4"
    >
      <Text className="font-medium">{area.name}</Text>
    </Pressable>
  );
}
