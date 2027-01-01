import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { ProjectStatus } from '../generated/prisma/enums.js';
import {
  Attachment,
  AttachmentsProperty,
} from '../attachments/attachment.dto.js';
import { Cover, CoverProperty } from '../covers/cover.dto.js';
import { Image, ImagesProperty } from '../images/image.dto.js';
import { IsDateOnly } from '../validation/date.js';
import {
  ItemView,
  OptionalEnum,
  SortDirectionParam,
  type SortDirection,
} from '../validation/list.js';
import { FilterCounts } from '../validation/filter-counts.js';
import { Page, Paging } from '../validation/paging.js';
import {
  DescriptionField,
  IsOmittable,
  RequiredText,
} from '../validation/text.js';

const NAME_MAX = 200;

export class CreateProject {
  @ApiProperty({ minLength: 1, maxLength: NAME_MAX })
  @RequiredText(NAME_MAX)
  name: string;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({
    enum: ProjectStatus,
    enumName: 'ProjectStatus',
    default: ProjectStatus.not_started,
  })
  @IsOmittable()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @ApiPropertyOptional({ type: String, format: 'date', nullable: true })
  @IsOptional()
  @IsDateOnly()
  dueDate?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;
}

/** Omitted fields are left unchanged. */
export class UpdateProject {
  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX })
  @IsOmittable()
  @RequiredText(NAME_MAX)
  name?: string;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({ enum: ProjectStatus, enumName: 'ProjectStatus' })
  @IsOmittable()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    description: 'Null removes the due date',
  })
  @IsOptional()
  @IsDateOnly()
  dueDate?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Null removes the project from its area',
  })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;
}

export const ProjectSort = {
  name: 'name',
  status: 'status',
  dueDate: 'dueDate',
  area: 'area',
} as const;
export type ProjectSort = (typeof ProjectSort)[keyof typeof ProjectSort];

export const ProjectDue = {
  overdue: 'overdue',
  within_week: 'within_week',
  none: 'none',
} as const;
export type ProjectDue = (typeof ProjectDue)[keyof typeof ProjectDue];

export class ListProjects extends Paging {
  @OptionalEnum(ItemView, 'ItemView', 'Both active and archived unless given')
  view?: ItemView;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOmittable()
  @IsUUID()
  areaId?: string;

  @OptionalEnum(ProjectStatus, 'ProjectStatus')
  status?: ProjectStatus;

  @OptionalEnum(
    ProjectDue,
    'ProjectDue',
    'Overdue is before today, and within a week is from today to 7 days ahead. Both leave out finished and archived projects. None is every project without a due date',
  )
  due?: ProjectDue;

  @OptionalEnum(ProjectSort, 'ProjectSort', 'Newest first unless given')
  sort?: ProjectSort;

  @SortDirectionParam()
  direction?: SortDirection;
}

export class Project {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ enum: ProjectStatus, enumName: 'ProjectStatus' })
  status: ProjectStatus;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  dueDate: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  areaId: string | null;

  @CoverProperty()
  cover: Cover | null;

  @ImagesProperty()
  images: Image[];

  @AttachmentsProperty()
  attachments: Attachment[];

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the project is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class ProjectList extends Page {
  @ApiProperty({ type: [Project] })
  items: Project[];
}

export class CountProjects extends PickType(ListProjects, [
  'view',
  'areaId',
  'status',
  'due',
]) {}

/** Each allows for the other filters that are in use. */
export class ProjectCounts {
  @ApiProperty({ type: FilterCounts })
  status: FilterCounts;

  @ApiProperty({ type: FilterCounts })
  due: FilterCounts;

  @ApiProperty({ type: FilterCounts })
  area: FilterCounts;
}
