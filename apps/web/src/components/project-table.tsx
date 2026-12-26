import type { Area, Project } from '@personal-assistant/api-client';
import { ItemRow, ItemTable } from '@/components/item-table';
import {
  ArchiveProjectButton,
  ProjectAreaCell,
  ProjectNameCell,
} from '@/components/project-cells';
import { nameOf } from '@/lib/options';

export const ProjectTable = ({
  projects,
  areas,
  empty,
}: {
  projects: Project[];
  areas: Area[];
  empty: string;
}) => (
  <ItemTable
    items={projects}
    columns={[
      { label: 'Name', sortBy: (project) => project.name },
      {
        label: 'Area',
        sortBy: (project) => nameOf(areas, project.areaId),
        width: 'w-60',
      },
    ]}
    empty={empty}
  >
    {(project) => (
      <ItemRow
        key={project.id}
        name={project.name}
        address={`/projects/${project.id}`}
        cells={[
          <ProjectNameCell key="name" project={project} />,
          <ProjectAreaCell key="area" project={project} areas={areas} />,
        ]}
        archiveButton={<ArchiveProjectButton project={project} isIcon />}
      />
    )}
  </ItemTable>
);
