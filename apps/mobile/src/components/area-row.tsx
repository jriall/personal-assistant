import type { Area } from '@personal-assistant/api-client';
import { useRouter } from 'expo-router';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { RowPressable } from '@/components/ui/row-pressable';

/** An area, which opens when tapped. */
export function AreaRow({ area }: { area: Area }) {
  const router = useRouter();
  return (
    <RowPressable
      accessibilityLabel={[area.name, descriptionLabel(area.description)]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.navigate({ pathname: '/areas/[id]', params: { id: area.id } })
      }
      className="min-h-12 justify-center border-b border-border bg-background px-4 py-2"
    >
      <RowTitle title={area.name} description={area.description} />
    </RowPressable>
  );
}
