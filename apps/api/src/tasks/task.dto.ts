import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import { IsOmittable, RequiredText, Text } from '../validation/text.js';

const TITLE_MAX = 500;
const DESCRIPTION_MAX = 10_000;

export class CreateTask {
  @ApiProperty({ minLength: 1, maxLength: TITLE_MAX })
  @RequiredText(TITLE_MAX)
  title: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: DESCRIPTION_MAX,
  })
  @IsOptional()
  @Text(DESCRIPTION_MAX)
  description?: string | null;
}

/** Omitted fields are left unchanged. */
export class UpdateTask {
  @ApiPropertyOptional({ minLength: 1, maxLength: TITLE_MAX })
  @IsOmittable()
  @RequiredText(TITLE_MAX)
  title?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: DESCRIPTION_MAX,
    description: 'Null removes the description',
  })
  @IsOptional()
  @Text(DESCRIPTION_MAX)
  description?: string | null;
}

export class Task {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the task is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

// An object rather than a bare array, so paging can be added later.
export class TaskList {
  @ApiProperty({ type: [Task] })
  items: Task[];
}
