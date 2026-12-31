import { ApiProperty } from '@nestjs/swagger';
import { Matches, MaxLength } from 'class-validator';

const ADDRESS_MAX = 4096;

export class SavePushAddress {
  @ApiProperty({
    maxLength: ADDRESS_MAX,
    description: 'What Firebase Cloud Messaging gave the app',
  })
  @MaxLength(ADDRESS_MAX)
  @Matches(/^[\w:-]+$/, {
    message: 'address must have only letters, digits, :, - and _',
  })
  address: string;
}

export const PushTestStatus = {
  sent: 'sent',
  turned_off: 'turned_off',
  failed: 'failed',
} as const;
export type PushTestStatus =
  (typeof PushTestStatus)[keyof typeof PushTestStatus];

export class PushTest {
  @ApiProperty({
    enum: PushTestStatus,
    enumName: 'PushTestStatus',
    description:
      'Sent if Google accepted it, which does not mean that the phone showed it. Turned off if the phone has no address, or one that no longer works: save it again',
  })
  status: PushTestStatus;
}
