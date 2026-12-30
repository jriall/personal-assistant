import { ApiProperty } from '@nestjs/swagger';

export const CalendarStatus = {
  on: 'on',
  off: 'off',
  unavailable: 'unavailable',
} as const;
export type CalendarStatus =
  (typeof CalendarStatus)[keyof typeof CalendarStatus];

/** Has either both times or both dates. */
export class CalendarEvent {
  @ApiProperty({
    description: 'Different for each time that a recurring event happens',
  })
  id: string;

  @ApiProperty({
    example: 'Dentist',
    description: 'What to show, which is Busy when the title is private',
  })
  title: string;

  @ApiProperty({
    description:
      "Whether it is in the user's own calendar, which is the first in the settings, rather than only in one shared with them",
  })
  isOwn: boolean;

  @ApiProperty({ type: String, nullable: true, example: 'High Street' })
  location: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null if it lasts all day',
  })
  startsAt: Date | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null if it lasts all day',
  })
  endsAt: Date | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The first day, only if it lasts all day',
  })
  startsOn: string | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The last day, only if it lasts all day',
  })
  endsOn: string | null;
}

export class Calendar {
  @ApiProperty({
    enum: CalendarStatus,
    enumName: 'CalendarStatus',
    description:
      'Off when no calendar has been set up, and unavailable when any of them could not be read. Neither has any events',
  })
  status: CalendarStatus;

  @ApiProperty({ type: [CalendarEvent] })
  events: CalendarEvent[];
}
