import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class FieldError {
  @ApiProperty({ example: 'title' })
  field: string;

  @ApiProperty({ type: [String], example: ['title should not be empty'] })
  messages: string[];
}

/** The body of every error response. */
export class ApiError {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Validation failed' })
  message: string;

  @ApiPropertyOptional({
    type: [FieldError],
    description: 'Present when request validation failed',
  })
  fields?: FieldError[];
}
