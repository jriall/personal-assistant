import type { Note } from '@personal-assistant/api-client';
import { formatTime } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { FolderIcon, LayersIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Place } from '@/components/place';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Text } from '@/components/ui/text';

/** A note, which opens when tapped. */
export function NoteRow({
  note,
  project = null,
  area = null,
}: {
  note: Note;
  /** The names of its project and area. Leave out where they are clear. */
  project?: string | null;
  area?: string | null;
}) {
  const router = useRouter();
  const updated = `Updated ${formatTime(note.updatedAt)}`;
  return (
    <Pressable
      role="button"
      accessibilityLabel={[
        note.title,
        project && `project ${project}`,
        area && `area ${area}`,
        updated,
        descriptionLabel(note.description),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.navigate({ pathname: '/notes/[id]', params: { id: note.id } })
      }
      className="min-h-12 justify-center gap-1 border-b border-border bg-background px-4 py-2"
    >
      <RowTitle title={note.title} description={note.description} />
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        <Text className="text-sm text-muted-foreground">{updated}</Text>
        {project && <Place icon={FolderIcon} name={project} />}
        {area && <Place icon={LayersIcon} name={area} />}
      </View>
    </Pressable>
  );
}
