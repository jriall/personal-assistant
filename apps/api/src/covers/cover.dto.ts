import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsEnum,
  IsInt,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

/** What can have a cover. All of these can have other uploads too. */
export const CoverItemType = {
  project: 'project',
  area: 'area',
  book: 'book',
  note: 'note',
} as const;
export type CoverItemType = (typeof CoverItemType)[keyof typeof CoverItemType];

/** The item that a cover belongs to. */
export class CoverItem {
  @ApiProperty({ enum: CoverItemType, enumName: 'CoverItemType' })
  @IsEnum(CoverItemType)
  itemType: CoverItemType;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId: string;
}

const PositionProperty = () =>
  ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: 100,
    description:
      'Which part to show when it is taller than its space, from 0 for the top to 100 for the bottom. A book’s cover is shown whole instead',
  });

export class UpdateCover {
  @PositionProperty()
  @IsInt()
  @Min(0)
  @Max(100)
  position: number;
}

export class Cover {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'integer' })
  width: number;

  @ApiProperty({ type: 'integer' })
  height: number;

  @PositionProperty()
  position: number;
}

/** The cover of an item, as part of that item. */
export const CoverProperty = () =>
  ApiProperty({
    type: Cover,
    nullable: true,
    description: 'Not one of its images. A link to it is a separate request',
  });

export class CoverLink {
  @ApiProperty({ description: 'When the links stop working' })
  expiresAt: Date;

  @ApiProperty({ description: 'The whole cover, at most 2560 pixels long' })
  url: string;

  @ApiProperty({
    description: 'A smaller copy, at most 1280 pixels long, or 720 for a book',
  })
  thumbnailUrl: string;
}

const LINKS_MAX = 100;

export class ListCoverLinks {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: LINKS_MAX,
    description: 'The IDs of covers, each repeated as its own parameter',
  })
  // One that is given only once arrives as plain text.
  @Transform(({ value }: { value: unknown }) =>
    value === undefined || Array.isArray(value) ? value : [value],
  )
  @ArrayMinSize(1)
  @ArrayMaxSize(LINKS_MAX)
  @IsUUID(undefined, { each: true })
  ids: string[];
}

export class SmallCoverLink {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    description:
      'The smaller copy, at most 1280 pixels long, or 720 for a book',
  })
  thumbnailUrl: string;
}

export class SmallCoverLinks {
  @ApiProperty({ description: 'When the links stop working' })
  expiresAt: Date;

  @ApiProperty({
    type: [SmallCoverLink],
    description: 'Leaves out any cover that is not there, in no set order',
  })
  items: SmallCoverLink[];
}
