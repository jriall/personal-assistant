import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { TITLE_MAX } from '../tasks/task.dto.js';
import { RequiredText } from '../validation/text.js';

export class SuggestArea {
  @ApiProperty({
    format: 'uuid',
    description:
      'The ID that the new task or recurring task will be created with. Only used to compare the suggestion with what is saved',
  })
  @IsUUID()
  taskId: string;

  @ApiProperty({
    minLength: 1,
    maxLength: TITLE_MAX,
    description: 'Of the new task, as it is so far',
  })
  @RequiredText(TITLE_MAX)
  title: string;
}

export class AreaSuggestion {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      'Null when there is no suggestion, whatever the reason, including when Claude could not be asked',
  })
  areaId: string | null;
}
