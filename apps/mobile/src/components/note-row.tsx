import type { Area, Note, Project } from '@personal-assistant/api-client';
import { available, formatTime, nameOf } from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { FolderIcon, LayersIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Place } from '@/components/place';
import type { Place as PlaceValues } from '@/components/place-fields';
import { OptionProperty } from '@/components/row-property';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { Text } from '@/components/ui/text';
import { RowPressable } from '@/components/ui/row-pressable';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { updateWithUndo } from '@/lib/note-changes';

/** A note, which opens when tapped anywhere but on its project or area. */
export function NoteRow({
  note: saved,
  projects = [],
  areas = [],
}: {
  note: Note;
  /** To show its project and area. Leave out where they are clear. */
  projects?: Project[];
  areas?: Area[];
}) {
  const router = useRouter();
  // What was chosen is shown while it is being saved.
  const { pending, change } = useFieldChanges<PlaceValues>(
    (changes, property, earlier) =>
      updateWithUndo({ ...saved, ...earlier }, changes, property),
  );
  const note = { ...saved, ...pending };
  const project = nameOf(projects, note.projectId);
  const area = nameOf(areas, note.areaId);
  const updated = `Updated ${formatTime(note.updatedAt)}`;
  return (
    <RowPressable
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
      className="border-b border-border bg-background px-4 pt-2"
    >
      <RowTitle title={note.title} description={note.description} />
      <View className="min-h-10 flex-row flex-wrap items-center gap-x-3">
        <Text className="text-sm text-muted-foreground">{updated}</Text>
        {project && (
          <OptionProperty
            label="Project"
            itemName={note.title}
            value={note.projectId}
            options={available(projects, note.projectId)}
            onChange={(projectId) => change({ projectId }, 'project')}
          >
            <Place icon={FolderIcon} name={project} />
          </OptionProperty>
        )}
        {area &&
          (note.projectId ? (
            // The project decides this.
            <Place icon={LayersIcon} name={area} />
          ) : (
            <OptionProperty
              label="Area"
              itemName={note.title}
              value={note.areaId}
              options={available(areas, note.areaId)}
              onChange={(areaId) => change({ areaId }, 'area')}
            >
              <Place icon={LayersIcon} name={area} />
            </OptionProperty>
          ))}
      </View>
    </RowPressable>
  );
}
