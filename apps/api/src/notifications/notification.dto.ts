import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

export class NotificationLink {
  @ApiProperty({ example: 'Open Planta', description: 'What to call it' })
  label: string;

  @ApiProperty({ example: 'https://link.getplanta.com', format: 'uri' })
  url: string;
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
    type: String,
    nullable: true,
    example: 'Buy a gift for Ada',
    description:
      'The title of the task that can be added from it. Null if there is none',
  })
  taskTitle: string | null;

  @ApiProperty({
    type: NotificationLink,
    nullable: true,
    description:
      'Somewhere to go because of it, which opens an app on a phone that has it. Null if there is none',
  })
  link: NotificationLink | null;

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
