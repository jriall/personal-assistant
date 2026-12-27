import type { Project } from '@personal-assistant/api-client';
import {
  formatDate,
  isProjectOverdue,
  projectStatusColors,
  projectStatusLabels,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { LayersIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { DueDate } from '@/components/due-date';
import { Pill } from '@/components/pill';
import { Place } from '@/components/place';
import { descriptionLabel, RowTitle } from '@/components/row-title';

/** A project, which opens when tapped. */
export function ProjectRow({
  project,
  area,
  today,
}: {
  project: Project;
  /** The name of its area. Leave out where it is already clear. */
  area?: string | null;
  today: string;
}) {
  const router = useRouter();
  // Undefined for a value added to the API after this app was built.
  const status: string | undefined = projectStatusLabels[project.status];
  const overdue = isProjectOverdue(project, today);
  return (
    <Pressable
      role="button"
      accessibilityLabel={[
        project.name,
        status,
        project.dueDate && `due ${formatDate(project.dueDate)}`,
        overdue && 'overdue',
        area && `area ${area}`,
        descriptionLabel(project.description),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.navigate({
          pathname: '/projects/[id]',
          params: { id: project.id },
        })
      }
      className="min-h-12 justify-center gap-1 border-b border-border bg-background px-4 py-2"
    >
      <RowTitle title={project.name} description={project.description} />
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {status && (
          <Pill color={projectStatusColors[project.status]} label={status} />
        )}
        {project.dueDate && (
          <DueDate date={project.dueDate} isOverdue={overdue} />
        )}
        {area && <Place icon={LayersIcon} name={area} />}
      </View>
    </Pressable>
  );
}
