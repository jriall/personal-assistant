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
  PaperclipIcon,
  StickyNoteIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import { Pill } from '@/components/pill';
import { Place } from '@/components/place';
import { Text } from '@/components/ui/text';
import { RowPressable } from '@/components/ui/row-pressable';

const types = {
  task: { icon: ListTodoIcon, pathname: '/tasks/[id]' },
  project: { icon: FolderIcon, pathname: '/projects/[id]' },
  area: { icon: LayersIcon, pathname: '/areas/[id]' },
  book: { icon: BookOpenIcon, pathname: '/books/[id]' },
  note: { icon: StickyNoteIcon, pathname: '/notes/[id]' },
  birthday: { icon: CakeIcon, pathname: '/birthdays/[id]' },
} as const;

/** Something that was found, which opens when tapped. */
export function SearchResultRow({ result }: { result: SearchResult }) {
  const router = useRouter();
  const { id, title, author, project, areas, excerpt, attachmentNames } =
    result;
  // Undefined for a type added to the API after this app was built, which has
  // no screen to open.
  const type: (typeof types)[keyof typeof types] | undefined =
    types[result.type];
  const label: string | undefined = resultLabels[result.type];
  const date = result.birthday && formatBirthday(result.birthday);
  const states = resultStates(result);
  return (
    <RowPressable
      disabled={!type}
      accessibilityLabel={[
        label,
        title,
        date,
        author && `by ${author}`,
        ...states.map((state) => state.label),
        project && `project ${project}`,
        ...areas.map((area) => `area ${area}`),
        excerpt,
        ...attachmentNames.map((name) => `attachment ${name}`),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        type && router.navigate({ pathname: type.pathname, params: { id } })
      }
      className="min-h-12 justify-center gap-1 border-b border-border bg-background px-4 py-2"
    >
      <Text className="font-medium">{title}</Text>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {type && label && <Place icon={type.icon} name={label} />}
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
      {attachmentNames.map((name, index) => (
        <Place key={index} icon={PaperclipIcon} name={name} />
      ))}
    </RowPressable>
  );
}
