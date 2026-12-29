import type {
  Area,
  ListProjects,
  ProjectSort,
} from '@personal-assistant/api-client';
import { LayersIcon } from 'lucide-react';
import {
  ItemRow,
  ItemTable,
  shownWithin,
  type Column,
} from '@/components/item-table';
import {
  ArchiveProjectButton,
  ProjectAreaCell,
  ProjectDueDateCell,
  ProjectNameCell,
  ProjectStatusCell,
} from '@/components/project-cells';
import type { SortParams } from '@/hooks/use-sort';
import { listProjects } from '@/lib/api';

const columns: Column<ProjectSort>[] = [
  { label: 'Name', sortKey: 'name' },
  { label: 'Status', sortKey: 'status', width: 'w-32' },
  { label: 'Due date', sortKey: 'dueDate', width: 'w-34', isFirstOnCard: true },
  { label: 'Area', sortKey: 'area', width: 'w-52', cardIcon: LayersIcon },
];

export const ProjectTable = ({
  query,
  areas,
  sortParams,
  isInArea = false,
  empty,
}: {
  /** Which projects to list. */
  query: ListProjects;
  areas: Area[];
  sortParams?: SortParams;
  /** For the section of an area's page, which does not repeat the area. */
  isInArea?: boolean;
  empty: string;
}) => (
  <ItemTable
    name="projects"
    queryKey={['projects', query]}
    list={(options) => listProjects({ ...query, ...options })}
    columns={shownWithin(isInArea ? 'area' : undefined, columns)}
    isPlainWhenEmpty={isInArea}
    sortParams={sortParams}
    empty={empty}
  >
    {(project) => (
      <ItemRow
        key={project.id}
        name={project.name}
        description={project.description}
        address={`/projects/${project.id}`}
        cells={[
          <ProjectNameCell key="name" project={project} />,
          <ProjectStatusCell
            key="status"
            project={project}
            quiet="not_started"
          />,
          <ProjectDueDateCell key="due-date" project={project} />,
          !isInArea && (
            <ProjectAreaCell key="area" project={project} areas={areas} />
          ),
        ].filter(Boolean)}
        archiveButton={<ArchiveProjectButton project={project} isIcon />}
      />
    )}
  </ItemTable>
);
