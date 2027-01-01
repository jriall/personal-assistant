import type { Area } from '@personal-assistant/api-client';
import { useRouter } from 'expo-router';
import { ArrowUpRightIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { colors } from '@/lib/theme';

/** The arrow at the end of a property, which opens what the property names. */
export const OpenButton = ({
  name,
  onPress,
}: {
  name: string;
  onPress: () => void;
}) => (
  <Pressable
    role="button"
    accessibilityLabel={`Open ${name}`}
    // As high as the row that it is in.
    className="h-9 w-12 items-center justify-center rounded-full active:bg-accent"
    onPress={onPress}
  >
    <ArrowUpRightIcon size={20} color={colors.mutedForeground} />
  </Pressable>
);

/** Opens the area of a book, or asks which if it has several. */
export function OpenAreasButton({
  ids,
  areas,
}: {
  ids: string[];
  areas: Area[];
}) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const chosen = areas
    .filter(({ id }) => ids.includes(id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const open = ({ id }: Area) => {
    setIsAsking(false);
    router.navigate({ pathname: '/areas/[id]', params: { id } });
  };
  const [first, ...others] = chosen;
  if (!first) return null;
  if (others.length === 0) {
    return <OpenButton name={first.name} onPress={() => open(first)} />;
  }
  return (
    <>
      <OpenButton name="an area" onPress={() => setIsAsking(true)} />
      <Sheet
        title="Open an area"
        isOpen={isAsking}
        onClose={() => setIsAsking(false)}
      >
        {chosen.map((area) => (
          <Pressable
            key={area.id}
            role="button"
            accessibilityLabel={`Open ${area.name}`}
            className="min-h-14 justify-center px-6 active:bg-accent"
            onPress={() => open(area)}
          >
            <Text>{area.name}</Text>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
