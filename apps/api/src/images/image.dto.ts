import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUUID } from 'class-validator';

/** What an image can be added to. */
export const ImageItemType = {
  task: 'task',
  project: 'project',
  area: 'area',
  book: 'book',
  note: 'note',
} as const;
export type ImageItemType = (typeof ImageItemType)[keyof typeof ImageItemType];

/** The item that images belong to. */
export class ImageItem {
  @ApiProperty({ enum: ImageItemType, enumName: 'ImageItemType' })
  @IsEnum(ImageItemType)
  itemType: ImageItemType;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId: string;
}

export class Image {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'integer' })
  width: number;

  @ApiProperty({ type: 'integer' })
  height: number;
}

/** The images of an item, as part of that item. */
export const ImagesProperty = () =>
  ApiProperty({
    type: [Image],
    description: 'Oldest first. Links to them are a separate request',
  });

export class ImageLink {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'The whole image, at most 2560 pixels long' })
  url: string;

  @ApiProperty({ description: 'A smaller copy, at most 400 pixels long' })
  thumbnailUrl: string;
}

export class ImageLinks {
  @ApiProperty({ description: 'When the links stop working' })
  expiresAt: Date;

  @ApiProperty({ type: [ImageLink], description: 'Oldest first' })
  items: ImageLink[];
}
