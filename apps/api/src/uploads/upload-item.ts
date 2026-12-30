import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUUID } from 'class-validator';

/** What files can be added to. */
export const UploadItemType = {
  task: 'task',
  project: 'project',
  area: 'area',
  book: 'book',
  note: 'note',
} as const;
export type UploadItemType =
  (typeof UploadItemType)[keyof typeof UploadItemType];

/** The item that files belong to. */
export class UploadItem {
  @ApiProperty({ enum: UploadItemType, enumName: 'UploadItemType' })
  @IsEnum(UploadItemType)
  itemType: UploadItemType;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  itemId: string;
}

/** The columns that say which item a file belongs to. */
export const itemColumns = ({ itemType, itemId }: UploadItem) => ({
  taskId: itemType === 'task' ? itemId : null,
  projectId: itemType === 'project' ? itemId : null,
  areaId: itemType === 'area' ? itemId : null,
  bookId: itemType === 'book' ? itemId : null,
  noteId: itemType === 'note' ? itemId : null,
});
