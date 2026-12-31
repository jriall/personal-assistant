import { ApiProperty } from '@nestjs/swagger';

export class MorningBriefing {
  @ApiProperty({
    type: String,
    nullable: true,
    example:
      'Your physio and bank call overlap from 10:30 to 11:00, so move one of them.',
    description:
      'Plain text. Null when there is nothing to say, before 05:00, from 18:00, and when it could not be written',
  })
  text: string | null;
}
