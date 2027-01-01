import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
import { Page, Paging } from '../validation/paging.js';
import {
  DescriptionField,
  IsOmittable,
  RequiredText,
} from '../validation/text.js';

const NAME_MAX = 200;

export class CreateArea {
  @ApiProperty({ minLength: 1, maxLength: NAME_MAX })
  @RequiredText(NAME_MAX)
  name: string;

  @DescriptionField()
  description?: string | null;
}

/** Omitted fields are left unchanged. */
export class UpdateArea {
  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX })
  @IsOmittable()
  @RequiredText(NAME_MAX)
  name?: string;

  @DescriptionField()
  description?: string | null;
}

export const AreaSort = { name: 'name' } as const;
export type AreaSort = (typeof AreaSort)[keyof typeof AreaSort];

export class ListAreas extends Paging {
  @OptionalEnum(ItemView, 'ItemView', 'Both active and archived unless given')
  view?: ItemView;

  @OptionalEnum(AreaSort, 'AreaSort', 'Newest first unless given')
  sort?: AreaSort;

  @SortDirectionParam()
  direction?: SortDirection;
}

export class Area {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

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
    description: 'Null while the area is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class AreaList extends Page {
  @ApiProperty({ type: [Area] })
  items: Area[];
}
