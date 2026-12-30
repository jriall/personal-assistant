import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { Page, Paging } from '../validation/paging.js';
import { IsOmittable, RequiredText } from '../validation/text.js';

const TEXT_MAX = 200;

export class Search extends Paging {
  @ApiProperty({
    minLength: 1,
    maxLength: TEXT_MAX,
    description: 'Words to find, in any order',
  })
  @RequiredText(TEXT_MAX)
  text: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'Send true to load results again that are already on screen, which is not counted as another search',
  })
  @IsOmittable()
  @IsBoolean()
  isRefresh?: boolean;
}

export const SearchResultType = {
  task: 'task',
  project: 'project',
  area: 'area',
  book: 'book',
  note: 'note',
  birthday: 'birthday',
} as const;
export type SearchResultType =
  (typeof SearchResultType)[keyof typeof SearchResultType];

/** How a task or project ended. */
export const SearchResultOutcome = {
  done: 'done',
  not_doing: 'not_doing',
} as const;
export type SearchResultOutcome =
  (typeof SearchResultOutcome)[keyof typeof SearchResultOutcome];

/** The date of a birthday, without when it is next. */
export class FoundBirthday {
  @ApiProperty({ type: 'integer' })
  day: number;

  @ApiProperty({ type: 'integer' })
  month: number;

  @ApiProperty({
    type: 'integer',
    nullable: true,
    description: 'Null when it is not known',
  })
  year: number | null;
}

export class SearchResult {
  @ApiProperty({ enum: SearchResultType, enumName: 'SearchResultType' })
  type: SearchResultType;

  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'The name, for a project, area or birthday' })
  title: string;

  @ApiProperty({ type: String, nullable: true, description: 'Only for a book' })
  author: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The name of the project it is in',
  })
  project: string | null;

  @ApiProperty({
    type: [String],
    description:
      "The names of the areas it is in, which include its project's area",
  })
  areas: string[];

  @ApiProperty({
    enum: SearchResultOutcome,
    enumName: 'SearchResultOutcome',
    nullable: true,
    description: 'Null unless it is a task or project that has ended',
  })
  outcome: SearchResultOutcome | null;

  @ApiProperty({
    type: FoundBirthday,
    nullable: true,
    description: 'Only for a birthday',
  })
  birthday: FoundBirthday | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while it is active',
  })
  archivedAt: Date | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Part of the description, as plain text. Null if the title and author have every word, or only an attachment has any',
  })
  excerpt: string | null;

  @ApiProperty({
    type: [String],
    description:
      'The names of its attachments that have any of the words. Empty if the title and author have every word',
  })
  attachmentNames: string[];
}

export class SearchResults extends Page {
  @ApiProperty({ type: [SearchResult] })
  items: SearchResult[];

  @ApiProperty({
    description:
      'True if nothing has every word, so the results are only similar',
  })
  isFuzzy: boolean;
}
