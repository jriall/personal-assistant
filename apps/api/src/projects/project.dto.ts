import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { IsOmittable, RequiredText } from '../validation/text.js';

const NAME_MAX = 200;

export class CreateProject {
  @ApiProperty({ minLength: 1, maxLength: NAME_MAX })
  @RequiredText(NAME_MAX)
  name: string;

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

export class Project {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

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
