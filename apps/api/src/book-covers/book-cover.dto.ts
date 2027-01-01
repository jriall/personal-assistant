import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsUUID, Max, Min, MinLength } from 'class-validator';
import { RequiredText } from '../validation/text.js';

export const MATCHES_MAX = 8;
export const CHOICES_MAX = 12;
/** The largest number that the database can hold. */
const COVER_ID_MAX = 2_147_483_647;

const CoverIdProperty = (nullable = false) =>
  ApiProperty({
    type: 'integer',
    nullable,
    minimum: 1,
    maximum: COVER_ID_MAX,
    description: 'Open Library’s number for a cover',
  });

export class FindBookMatches {
  @ApiProperty({
    minLength: 3,
    maxLength: 500,
    description: 'All or part of a title. Sent to Open Library',
  })
  @RequiredText(500)
  @MinLength(3)
  title: string;
}

/** A book on Open Library. Its year and length are only for telling it apart. */
export class BookMatch {
  @ApiProperty({ description: 'Different for each match' })
  key: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  author: string | null;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'When it was first published, which is often wrong',
  })
  year: number | null;

  @ApiProperty({ type: 'integer', nullable: true })
  pageCount: number | null;

  @CoverIdProperty(true)
  openLibraryCoverId: number | null;
}

export class BookMatches {
  @ApiProperty({ type: [BookMatch], maxItems: MATCHES_MAX })
  items: BookMatch[];
}

export class CoverChoices {
  @ApiProperty({
    type: 'integer',
    nullable: true,
    description:
      'The cover in use, which is also among the items. Null if there is none, or it is a photo that the user added',
  })
  current: number | null;

  @ApiProperty({
    type: [Number],
    maxItems: CHOICES_MAX,
    description:
      'Open Library’s numbers for the covers to choose from. Empty without an author, because many books share a title',
  })
  items: number[];
}

export class ChooseCover {
  @ApiProperty({
    format: 'uuid',
    description:
      'The ID that the cover will have. The app chooses it, and can safely try again with the same one',
  })
  @IsUUID()
  coverId: string;

  @CoverIdProperty()
  @IsInt()
  @Min(1)
  @Max(COVER_ID_MAX)
  openLibraryCoverId: number;
}

export class CoverPreview {
  @CoverIdProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(COVER_ID_MAX)
  coverId: number;
}
