import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsOptional, IsUUID, ValidateIf } from 'class-validator';
import {
  Attachment,
  AttachmentsProperty,
} from '../attachments/attachment.dto.js';
import { Cover, CoverProperty } from '../covers/cover.dto.js';
import { Image, ImagesProperty } from '../images/image.dto.js';
import {
  ItemView,
  OptionalEnum,
  SortDirectionParam,
  type SortDirection,
} from '../validation/list.js';
import { FilterCounts, NONE } from '../validation/filter-counts.js';
import { Page, Paging } from '../validation/paging.js';
import {
  DescriptionField,
  IsOmittable,
  RequiredText,
} from '../validation/text.js';

const TITLE_MAX = 500;
/** Longer than other descriptions, because it is the note itself. */
const DESCRIPTION_MAX = 100_000;

export class CreateNote {
  @ApiProperty({ minLength: 1, maxLength: TITLE_MAX })
  @RequiredText(TITLE_MAX)
  title: string;

  @DescriptionField(DESCRIPTION_MAX)
  description?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      "The note's own area. Not allowed for a note in a project, which takes the project's area",
  })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;
}

/** Omitted fields are left unchanged. */
export class UpdateNote {
  @ApiPropertyOptional({ minLength: 1, maxLength: TITLE_MAX })
  @IsOmittable()
  @RequiredText(TITLE_MAX)
  title?: string;

  @DescriptionField(DESCRIPTION_MAX)
  description?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: "Joining or leaving a project removes the note's own area",
  })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      "The note's own area. Not allowed for a note in a project, which takes the project's area",
  })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;
}

export const NoteSort = {
  title: 'title',
  project: 'project',
  area: 'area',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
} as const;
export type NoteSort = (typeof NoteSort)[keyof typeof NoteSort];

/** An optional query parameter that is an ID or `none`. */
const PlaceFilter = (description: string) =>
  applyDecorators(
    ApiPropertyOptional({ type: String, description }),
    IsOmittable(),
    ValidateIf((_, value: unknown) => value !== NONE),
    IsUUID(),
  );

export class ListNotes extends Paging {
  @OptionalEnum(ItemView, 'ItemView', 'Both active and archived unless given')
  view?: ItemView;

  @PlaceFilter('The ID of a project, or none for notes without a project')
  projectId?: string;

  @PlaceFilter(
    'The ID of an area, or none for notes without an area. Notes in a project count as being in its area',
  )
  areaId?: string;

  @OptionalEnum(
    NoteSort,
    'NoteSort',
    'Most recently updated first unless given',
  )
  sort?: NoteSort;

  @SortDirectionParam()
  direction?: SortDirection;
}

export class Note {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  projectId: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      "The project's area if the note is in a project, otherwise its own",
  })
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
    description: 'Null while the note is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class NoteList extends Page {
  @ApiProperty({ type: [Note] })
  items: Note[];
}

export class CountNotes extends PickType(ListNotes, [
  'view',
  'projectId',
  'areaId',
]) {}

/** Each allows for the other filters that are in use. */
export class NoteCounts {
  @ApiProperty({ type: FilterCounts })
  project: FilterCounts;

  @ApiProperty({ type: FilterCounts })
  area: FilterCounts;
}
