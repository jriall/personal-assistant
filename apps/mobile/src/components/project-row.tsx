import type { Area, Project } from '@personal-assistant/api-client';
import {
  available,
  formatDate,
  isProjectOverdue,
  nameOf,
  projectStatusLabels,
  projectStatusOptions,
} from '@personal-assistant/shared';
import { useRouter } from 'expo-router';
import { LayersIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { DueDate } from '@/components/due-date';
import { Place } from '@/components/place';
import type { ProjectFieldValues } from '@/components/project-fields';
import { DateProperty, OptionProperty } from '@/components/row-property';
import { descriptionLabel, RowTitle } from '@/components/row-title';
import { useFieldChanges } from '@/hooks/use-field-changes';
import { updateWithUndo } from '@/lib/project-changes';

/** A project, which opens when tapped anywhere but on a property. */
export function ProjectRow({
  project: saved,
  areas = [],
  today,
}: {
  project: Project;
  /** To show its area. Leave out where it is already clear. */
  areas?: Area[];
  today: string;
}) {
  const router = useRouter();
  // What was chosen is shown while it is being saved.
  const { pending, change } = useFieldChanges<ProjectFieldValues>(
    (changes, property, earlier) =>
      updateWithUndo({ ...saved, ...earlier }, changes, property),
  );
  const project = { ...saved, ...pending };
  const area = nameOf(areas, project.areaId);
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
      className="border-b border-border bg-background px-4 pt-2"
    >
      <RowTitle title={project.name} description={project.description} />
      <View className="min-h-10 flex-row flex-wrap items-center gap-x-3">
        <OptionProperty
          label="Status"
          itemName={project.name}
          value={project.status}
          options={projectStatusOptions}
          onChange={(status) => change({ status }, 'status')}
        />
        <DateProperty
          label="Due date"
          itemName={project.name}
          value={project.dueDate}
          onChange={(dueDate) => change({ dueDate }, 'due date')}
        >
          {project.dueDate && (
            <DueDate date={project.dueDate} isOverdue={overdue} />
          )}
        </DateProperty>
        {area && (
          <OptionProperty
            label="Area"
            itemName={project.name}
            value={project.areaId}
            options={available(areas, project.areaId)}
            onChange={(areaId) => change({ areaId }, 'area')}
          >
            <Place icon={LayersIcon} name={area} />
          </OptionProperty>
        )}
      </View>
    </Pressable>
  );
}
