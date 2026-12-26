import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOmittable, RequiredText } from '../validation/text.js';

const NAME_MAX = 200;

export class CreateArea {
  @ApiProperty({ minLength: 1, maxLength: NAME_MAX })
  @RequiredText(NAME_MAX)
  name: string;
}

/** Omitted fields are left unchanged. */
export class UpdateArea {
  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX })
  @IsOmittable()
  @RequiredText(NAME_MAX)
  name?: string;
}

export class Area {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the area is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

// An object rather than a bare array, so paging can be added later.
export class AreaList {
  @ApiProperty({ type: [Area] })
  items: Area[];
}
