import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { RequiredText } from '../validation/text.js';

const NAME_MAX = 255;

/** What is sent with the file, in the same form. */
export class AttachmentDetails {
  @RequiredText(NAME_MAX)
  @Matches(/^[^\p{Cc}/\\]*$/u, {
    message: 'name must not contain slashes or control characters',
  })
  name: string;
}

export class Attachment {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'With its ending, such as manual.pdf' })
  name: string;

  @ApiProperty({
    description:
      'Judged by its content. Others can be added, so allow for ones you do not know',
    example: 'application/pdf',
  })
  mimeType: string;

  @ApiProperty({ type: 'integer' })
  sizeBytes: number;
}

/** The attachments of an item, as part of that item. */
export const AttachmentsProperty = () =>
  ApiProperty({
    type: [Attachment],
    description: 'Oldest first. A link to open one is a separate request',
  });

export class AttachmentLink {
  @ApiProperty({ description: 'When the link stops working' })
  expiresAt: Date;

  @ApiProperty()
  url: string;
}
