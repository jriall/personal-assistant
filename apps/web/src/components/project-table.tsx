import type {
  Area,
  ListProjects,
  ProjectSort,
} from '@personal-assistant/api-client';
import { ItemRow, ItemTable, type Column } from '@/components/item-table';
import {
  ArchiveProjectButton,
  ProjectAreaCell,
  ProjectNameCell,
} from '@/components/project-cells';
import { listProjects } from '@/lib/api';

const columns: Column<ProjectSort>[] = [
  { label: 'Name', sortKey: 'name' },
  { label: 'Area', sortKey: 'area', width: 'w-60' },
];

export const ProjectTable = ({
  query,
  areas,
  empty,
}: {
  /** Which projects to list. */
  query: ListProjects;
  areas: Area[];
  empty: string;
}) => (
  <ItemTable
    name="projects"
    queryKey={['projects', query]}
    list={(sort) => listProjects({ ...query, ...sort })}
    columns={columns}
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
