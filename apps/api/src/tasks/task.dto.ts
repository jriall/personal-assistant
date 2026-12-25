import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  NotContains,
  ValidateIf,
} from 'class-validator';

const TITLE_MAX = 500;
const DESCRIPTION_MAX = 10_000;

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );

// PostgreSQL cannot store this character in text.
const NoNullCharacter = () =>
  NotContains('\0', { message: '$property must not contain null characters' });

export class CreateTask {
  @ApiProperty({ minLength: 1, maxLength: TITLE_MAX })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(TITLE_MAX)
  @NoNullCharacter()
  title: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: DESCRIPTION_MAX,
  })
  @IsOptional()
  @IsString()
  @MaxLength(DESCRIPTION_MAX)
  @NoNullCharacter()
  description?: string | null;
}

/** Omitted fields are left unchanged. */
export class UpdateTask {
  @ApiPropertyOptional({ minLength: 1, maxLength: TITLE_MAX })
  // Unlike IsOptional, this rejects null.
  @ValidateIf((input: UpdateTask) => input.title !== undefined)
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(TITLE_MAX)
  @NoNullCharacter()
  title?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: DESCRIPTION_MAX,
    description: 'Null removes the description',
  })
  @IsOptional()
  @IsString()
  @MaxLength(DESCRIPTION_MAX)
  @NoNullCharacter()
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
