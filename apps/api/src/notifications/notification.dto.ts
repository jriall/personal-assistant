import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID } from 'class-validator';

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
