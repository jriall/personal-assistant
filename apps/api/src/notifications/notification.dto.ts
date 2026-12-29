import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class NotificationItem {
  // Not a fixed list, for the same reason as the type of a notification.
  @ApiProperty({
    example: 'birthday',
    description: 'What kind it is. Others may be added, so expect any value',
  })
  type: string;

  @ApiProperty({ format: 'uuid' })
  id: string;
}

export class Notification {
  @ApiProperty({ format: 'uuid' })
  id: string;

  // Not a fixed list, so that installed apps can show types added later.
  @ApiProperty({
    example: 'birthday_today',
    description: 'What kind it is. Others may be added, so expect any value',
  })
  type: string;

  @ApiProperty({ example: '🎂' })
  emoji: string;

  @ApiProperty({
    example: 'Ada turns 36 today',
    description:
      'What to show. It depends on the date, so it is only right on the day it was loaded',
  })
  text: string;

  @ApiProperty({
    type: NotificationItem,
    nullable: true,
    description: 'What it is about, to open. It may have been archived since',
  })
  item: NotificationItem | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Buy a gift for Ada',
    description:
      'The title of the task that can be added from it. Null if there is none',
  })
  taskTitle: string | null;

  @ApiProperty()
  createdAt: Date;
}

export class NotificationList {
  @ApiProperty({ type: [Notification] })
  items: Notification[];
}

export class DismissNotifications {
  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Any that are unknown or already dismissed are ignored',
  })
  @IsArray()
  @IsUUID(undefined, { each: true })
  ids: string[];
}
