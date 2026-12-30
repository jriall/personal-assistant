import type { SearchResult } from '@personal-assistant/api-client';
import {
  formatBirthday,
  resultLabels,
  resultStates,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import {
  BookOpenIcon,
  CakeIcon,
  FolderIcon,
  LayersIcon,
  ListTodoIcon,
  StickyNoteIcon,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import { Pill } from '@/components/pill';
import { Place } from '@/components/place';
import { Text } from '@/components/ui/text';
import { RowPressable } from '@/components/ui/row-pressable';
import { findScreen } from '@/lib/item-screens';

const icons = {
  task: ListTodoIcon,
  project: FolderIcon,
  area: LayersIcon,
  book: BookOpenIcon,
  note: StickyNoteIcon,
  birthday: CakeIcon,
};

/** Something that was found, which opens when tapped. */
export function SearchResultRow({ result }: { result: SearchResult }) {
  const router = useRouter();
  const { id, title, author, project, areas, excerpt } = result;
  const pathname = findScreen(result.type);
  // Both are undefined for a type added after this app was built.
  const icon: LucideIcon | undefined = icons[result.type];
  const label: string | undefined = resultLabels[result.type];
  const date = result.birthday && formatBirthday(result.birthday);
  const states = resultStates(result);
  return (
    <RowPressable
      disabled={!pathname}
      accessibilityLabel={[
        label,
        title,
        date,
        author && `by ${author}`,
        ...states.map((state) => state.label),
        project && `project ${project}`,
        ...areas.map((area) => `area ${area}`),
        excerpt,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => pathname && router.navigate({ pathname, params: { id } })}
      className="min-h-12 justify-center gap-1 border-b border-border bg-background px-4 py-2"
    >
      <Text className="font-medium">{title}</Text>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {icon && label && <Place icon={icon} name={label} />}
        {states.map((state) => (
          <Pill key={state.label} color={state.color} label={state.label} />
        ))}
        {date && <Text className="text-sm text-muted-foreground">{date}</Text>}
        {author && (
          <Text className="text-sm text-muted-foreground">{author}</Text>
        )}
        {project && <Place icon={FolderIcon} name={project} />}
        {areas.map((area) => (
          <Place key={area} icon={LayersIcon} name={area} />
        ))}
      </View>
      {excerpt && (
        <Text numberOfLines={3} className="text-sm">
          {excerpt}
        </Text>
      )}
    </RowPressable>
  );
}
