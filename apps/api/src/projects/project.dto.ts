import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import {
  ItemView,
  OptionalEnum,
  SortDirectionParam,
  type SortDirection,
} from '../validation/list.js';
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

export const ProjectSort = { name: 'name', area: 'area' } as const;
export type ProjectSort = (typeof ProjectSort)[keyof typeof ProjectSort];

export class ListProjects {
  @OptionalEnum(ItemView, 'ItemView', 'Both active and archived unless given')
  view?: ItemView;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOmittable()
  @IsUUID()
  areaId?: string;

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

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  areaId: string | null;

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

// An object rather than a bare array, so paging can be added later.
export class ProjectList {
  @ApiProperty({ type: [Project] })
  items: Project[];
}
