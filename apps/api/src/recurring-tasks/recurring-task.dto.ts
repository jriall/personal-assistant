import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  RepeatFrom,
  RepeatUnit,
  TaskAction,
  TaskPriority,
} from '../generated/prisma/enums.js';
import { TITLE_MAX } from '../tasks/task.dto.js';
import { IsDateOnly } from '../validation/date.js';
import { ItemView, OptionalEnum } from '../validation/list.js';
import { Page, Paging } from '../validation/paging.js';
import {
  DescriptionField,
  IsOmittable,
  RequiredText,
} from '../validation/text.js';
import { REPEAT_MAX, Schedule } from './schedule.dto.js';

export class CreateRecurringTask {
  @ApiProperty({
    format: 'uuid',
    description:
      'Chosen by the client. Sending it again returns the one already created',
  })
  @IsUUID()
  id: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Makes this task the first one, instead of creating it. Everything but the schedule then comes from the task',
  })
  @IsOmittable()
  @IsUUID()
  taskId?: string;

  @ApiPropertyOptional({
    minLength: 1,
    maxLength: TITLE_MAX,
    description: 'Required without a task',
  })
  @IsOmittable()
  @RequiredText(TITLE_MAX)
  title?: string;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({
    enum: TaskPriority,
    enumName: 'TaskPriority',
    nullable: true,
  })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      "Not allowed with a project, because the task takes the project's area",
  })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;

  @ApiProperty({ description: 'The first task is due on `startsOn`' })
  @IsObject()
  @ValidateNested()
  @Type(() => Schedule)
  schedule: Schedule;
}

/** Omitted fields are left unchanged. */
export class UpdateSchedule {
  @ApiPropertyOptional({ enum: RepeatFrom, enumName: 'RepeatFrom' })
  @IsOmittable()
  @IsEnum(RepeatFrom)
  repeatFrom?: RepeatFrom;

  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: REPEAT_MAX })
  @IsOmittable()
  @IsInt()
  @Min(1)
  @Max(REPEAT_MAX)
  every?: number;

  @ApiPropertyOptional({ enum: RepeatUnit, enumName: 'RepeatUnit' })
  @IsOmittable()
  @IsEnum(RepeatUnit)
  unit?: RepeatUnit;

  @ApiPropertyOptional({ type: String, format: 'date' })
  @IsOmittable()
  @IsDateOnly()
  startsOn?: string;
}

/**
 * Omitted fields are left unchanged. Also changes each unfinished task, where
 * it still has the old value.
 */
export class UpdateRecurringTask {
  @ApiPropertyOptional({ minLength: 1, maxLength: TITLE_MAX })
  @IsOmittable()
  @RequiredText(TITLE_MAX)
  title?: string;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({
    enum: TaskPriority,
    enumName: 'TaskPriority',
    nullable: true,
  })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;

  @ApiPropertyOptional({
    description:
      'Changing it moves the upcoming task, even if that was given another date',
  })
  @IsOmittable()
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateSchedule)
  schedule?: UpdateSchedule;
}

export class ListRecurringTasks extends Paging {
  @OptionalEnum(
    ItemView,
    'ItemView',
    'Active includes paused ones, and archived ones have stopped. Both unless given',
  )
  view?: ItemView;
}

export class PreviewDates extends UpdateSchedule {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Shows what changing this one would do. Without it, every part of the schedule is required',
  })
  @IsOmittable()
  @IsUUID()
  recurringTaskId?: string;

  // Everything in an address is text.
  @Type(() => Number)
  declare every?: number;
}

export class RecurringDates {
  @ApiProperty({
    type: [String],
    description:
      'The next few dates. Only one if it repeats after finishing, because later ones depend on when that is',
  })
  dates: string[];
}

export class StartRecurringTask {
  @ApiPropertyOptional({
    type: String,
    format: 'date',
    description:
      'When the upcoming task is due, instead of the suggested date. Ignored if it needs none',
  })
  @IsOmittable()
  @IsDateOnly()
  dueDate?: string;
}

export class ArchiveRecurringTask {
  @ApiPropertyOptional({
    default: false,
    description: 'Whether to skip and archive the upcoming task as well',
  })
  @IsOmittable()
  @IsBoolean()
  archiveCurrent?: boolean;
}

export class UpcomingTask {
  @ApiProperty({ format: 'uuid' })
  taskId: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  dueDate: string | null;

  @ApiProperty({ type: String, format: 'date' })
  scheduledOn: string;

  @ApiProperty({
    enum: TaskAction,
    enumName: 'TaskAction',
    description: 'The list it is in',
  })
  action: TaskAction;

  @ApiProperty({
    description: 'Whether it is due unusually soon after the last one was done',
  })
  isCloseToLast: boolean;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The date after it, if it is skipped today. Null for the last',
  })
  nextIfSkipped: string | null;
}

export class RecurringTask {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ enum: TaskPriority, enumName: 'TaskPriority', nullable: true })
  priority: TaskPriority | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  projectId: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: "The project's area if it is in a project, otherwise its own",
  })
  areaId: string | null;

  @ApiProperty()
  schedule: Schedule;

  @ApiProperty({
    type: UpcomingTask,
    nullable: true,
    description: 'The open task. Null while nothing is open',
  })
  upcoming: UpcomingTask | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description:
      'The date to suggest for starting again. Null while a task is open',
  })
  resumesOn: string | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The latest day that it was done, not skipped',
  })
  lastDoneOn: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  pausedAt: Date | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When it was stopped. Null while it is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class RecurringTaskList extends Page {
  @ApiProperty({ type: [RecurringTask] })
  items: RecurringTask[];
}
