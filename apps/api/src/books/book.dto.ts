import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { BookStatus } from '../generated/prisma/enums.js';
import {
  Attachment,
  AttachmentsProperty,
} from '../attachments/attachment.dto.js';
import { Cover, CoverProperty } from '../covers/cover.dto.js';
import { Image, ImagesProperty } from '../images/image.dto.js';
import { IsDateOnly } from '../validation/date.js';
import {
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
import { BookSort, BookView } from './book-views.js';

const TITLE_MAX = 500;
const AUTHOR_MAX = 200;
const RATING_MAX = 5;
const AREAS_MAX = 100;

// Creating and changing a book accept the same optional fields.

const AuthorField = () =>
  applyDecorators(
    ApiPropertyOptional({
      type: String,
      nullable: true,
      minLength: 1,
      maxLength: AUTHOR_MAX,
    }),
    IsOptional(),
    RequiredText(AUTHOR_MAX),
  );

const RatingField = () =>
  applyDecorators(
    ApiPropertyOptional({
      type: 'integer',
      nullable: true,
      minimum: 1,
      maximum: RATING_MAX,
    }),
    IsOptional(),
    IsInt(),
    Min(1),
    Max(RATING_MAX),
  );

const DateField = (description: string) =>
  applyDecorators(
    ApiPropertyOptional({
      type: String,
      format: 'date',
      nullable: true,
      description,
    }),
    IsOptional(),
    IsDateOnly(),
  );

const StartDateField = () =>
  DateField(
    'If left out when the book becomes reading, and there is none yet, it becomes today',
  );

const FinishDateField = () =>
  DateField(
    'Only for a book that has been read, and never before the start date. If left out when the book becomes read, it becomes today, unless the start date is later. Removed when the book stops being read',
  );

const AreaIdsField = (description?: string) =>
  applyDecorators(
    ApiPropertyOptional({
      type: [String],
      format: 'uuid',
      maxItems: AREAS_MAX,
      description,
    }),
    IsOmittable(),
    IsArray(),
    ArrayMaxSize(AREAS_MAX),
    IsUUID(undefined, { each: true }),
  );

export class CreateBook {
  @ApiProperty({ minLength: 1, maxLength: TITLE_MAX })
  @RequiredText(TITLE_MAX)
  title: string;

  @AuthorField()
  author?: string | null;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({
    enum: BookStatus,
    enumName: 'BookStatus',
    default: BookStatus.want_to_read,
  })
  @IsOmittable()
  @IsEnum(BookStatus)
  status?: BookStatus;

  @RatingField()
  rating?: number | null;

  @StartDateField()
  startDate?: string | null;

  @FinishDateField()
  finishDate?: string | null;

  @AreaIdsField()
  areaIds?: string[];
}

/** Omitted fields are left unchanged, except for the dates. */
export class UpdateBook {
  @ApiPropertyOptional({ minLength: 1, maxLength: TITLE_MAX })
  @IsOmittable()
  @RequiredText(TITLE_MAX)
  title?: string;

  @AuthorField()
  author?: string | null;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({ enum: BookStatus, enumName: 'BookStatus' })
  @IsOmittable()
  @IsEnum(BookStatus)
  status?: BookStatus;

  @RatingField()
  rating?: number | null;

  @StartDateField()
  startDate?: string | null;

  @FinishDateField()
  finishDate?: string | null;

  @AreaIdsField('Replaces all of the areas that the book was in')
  areaIds?: string[];
}

export class ListBooks extends Paging {
  @OptionalEnum(
    BookView,
    'BookView',
    'Active is everything not archived. Without a view, every book is returned, including archived ones',
  )
  view?: BookView;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOmittable()
  @IsUUID()
  areaId?: string;

  @OptionalEnum(BookSort, 'BookSort', "Used before the view's own order")
  sort?: BookSort;

  @SortDirectionParam()
  direction?: SortDirection;
}

export class Book {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  author: string | null;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ enum: BookStatus, enumName: 'BookStatus' })
  status: BookStatus;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    minimum: 1,
    maximum: RATING_MAX,
  })
  rating: number | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  startDate: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  finishDate: string | null;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Sorted by the names of the areas',
  })
  areaIds: string[];

  @ImagesProperty()
  images: Image[];

  @CoverProperty()
  cover: Cover | null;

  @AttachmentsProperty()
  attachments: Attachment[];

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the book is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class BookList extends Page {
  @ApiProperty({ type: [Book] })
  items: Book[];
}

export class CountBooks extends PickType(ListBooks, ['view', 'areaId']) {}

/** Each allows for the other filters that are in use. */
export class BookCounts {
  @ApiProperty({ type: FilterCounts })
  area: FilterCounts;
}
