import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import {
  TaskAction,
  TaskPriority,
  TaskStatus,
} from '../generated/prisma/enums.js';
import {
  Attachment,
  AttachmentsProperty,
} from '../attachments/attachment.dto.js';
import { Image, ImagesProperty } from '../images/image.dto.js';
import { IsDateOnly } from '../validation/date.js';
import { Schedule } from '../recurring-tasks/schedule.dto.js';
import {
  DESCRIPTION_MAX,
  DescriptionField,
  IsOmittable,
  RequiredText,
} from '../validation/text.js';
import {
  OptionalEnum,
  OptionalEnums,
  SortDirectionParam,
  type SortDirection,
} from '../validation/list.js';
import { FilterCounts } from '../validation/filter-counts.js';
import { Page, Paging } from '../validation/paging.js';
import { TaskSort, TaskView } from './task-views.js';

export const TITLE_MAX = 500;

export class CreateTask {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Chosen by the client. Sending it again returns the task already created',
  })
  @IsOmittable()
  @IsUUID()
  id?: string;

  @ApiProperty({ minLength: 1, maxLength: TITLE_MAX })
  @RequiredText(TITLE_MAX)
  title: string;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({
    enum: TaskAction,
    enumName: 'TaskAction',
    default: TaskAction.inbox,
  })
  @IsOmittable()
  @IsEnum(TaskAction)
  action?: TaskAction;

  @ApiPropertyOptional({
    enum: TaskStatus,
    enumName: 'TaskStatus',
    default: TaskStatus.not_started,
  })
  @IsOmittable()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiPropertyOptional({
    enum: TaskPriority,
    enumName: 'TaskPriority',
    nullable: true,
  })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    description: 'Required while the action is scheduled',
  })
  @IsOptional()
  @IsDateOnly()
  dueDate?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      "The task's own area. Not allowed for a task in a project, which takes the project's area",
  })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;
}

/** Omitted fields are left unchanged. */
export class UpdateTask {
  @ApiPropertyOptional({ minLength: 1, maxLength: TITLE_MAX })
  @IsOmittable()
  @RequiredText(TITLE_MAX)
  title?: string;

  @DescriptionField()
  description?: string | null;

  @ApiPropertyOptional({ enum: TaskAction, enumName: 'TaskAction' })
  @IsOmittable()
  @IsEnum(TaskAction)
  action?: TaskAction;

  @ApiPropertyOptional({ enum: TaskStatus, enumName: 'TaskStatus' })
  @IsOmittable()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiPropertyOptional({
    enum: TaskPriority,
    enumName: 'TaskPriority',
    nullable: true,
  })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    description: 'Required while the action is scheduled',
  })
  @IsOptional()
  @IsDateOnly()
  dueDate?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: "Joining or leaving a project removes the task's own area",
  })
  @IsOptional()
  @IsUUID()
  projectId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      "The task's own area. Not allowed for a task in a project, which takes the project's area",
  })
  @IsOptional()
  @IsUUID()
  areaId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    description:
      'The day that a recurring task was really done or skipped. Today unless given. Only for one that is finished, or that this finishes',
  })
  @IsOmittable()
  @IsDateOnly()
  finishedOn?: string;
}

/** Text from Claude for the end of a description. Not in the OpenAPI spec. */
export class AddToDescription {
  @RequiredText(DESCRIPTION_MAX)
  text: string;
}

export class ListTasks extends Paging {
  @ApiPropertyOptional({
    enum: TaskView,
    enumName: 'TaskView',
    description:
      'Next also shows scheduled tasks that are due, and active is everything not archived. Due soon is every open task due in the next 7 days or overdue, and done today leaves out those not done. Without a view, every task is returned, including archived ones',
  })
  @IsOmittable()
  @IsEnum(TaskView)
  view?: TaskView;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOmittable()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Includes tasks in projects that belong to the area',
  })
  @IsOmittable()
  @IsUUID()
  areaId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The history of a recurring task, with the open one first',
  })
  @IsOmittable()
  @IsUUID()
  recurringTaskId?: string;

  @OptionalEnums(
    TaskAction,
    'TaskAction',
    'Repeat to include more than one action. Every action unless given',
  )
  action?: TaskAction[];

  @OptionalEnums(
    TaskStatus,
    'TaskStatus',
    'Repeat to include more than one status. Every status in the view unless given',
  )
  status?: TaskStatus[];

  @OptionalEnum(TaskSort, 'TaskSort', "Used before the view's own order")
  sort?: TaskSort;

  @SortDirectionParam()
  direction?: SortDirection;
}

/** How a task that repeats relates to its recurring task. */
export class Recurrence {
  @ApiProperty({ format: 'uuid' })
  recurringTaskId: string;

  @ApiProperty({
    type: 'integer',
    minimum: 1,
    description: 'Its number, counting from 1',
  })
  occurrence: number;

  @ApiProperty({
    type: String,
    format: 'date',
    description: 'The date the schedule gave. Changing the due date keeps it',
  })
  scheduledOn: string;

  @ApiProperty()
  schedule: Schedule;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The latest day that an earlier one was done, not skipped',
  })
  lastDoneOn: string | null;

  @ApiProperty({
    description:
      'Whether it is due unusually soon after the last one was done, so that the user may want to skip it',
  })
  isCloseToLast: boolean;
}

export class Task {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ enum: TaskAction, enumName: 'TaskAction' })
  action: TaskAction;

  @ApiProperty({ enum: TaskStatus, enumName: 'TaskStatus' })
  status: TaskStatus;

  @ApiProperty({ enum: TaskPriority, enumName: 'TaskPriority', nullable: true })
  priority: TaskPriority | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  dueDate: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  projectId: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      "The project's area if the task is in a project, otherwise its own",
  })
  areaId: string | null;

  @ImagesProperty()
  images: Image[];

  @AttachmentsProperty()
  attachments: Attachment[];

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'When the task became done or not doing. Null while it is unfinished',
  })
  completedAt: Date | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description:
      'The day that a recurring task was really done or skipped. Null for other tasks',
  })
  finishedOn: string | null;

  @ApiProperty({
    type: Recurrence,
    nullable: true,
    description: 'Null unless the task belongs to a recurring task',
  })
  recurrence: Recurrence | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Null while the task is active',
  })
  archivedAt: Date | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}

export class TaskList extends Page {
  @ApiProperty({ type: [Task] })
  items: Task[];
}

export class CountTasks extends PickType(ListTasks, [
  'view',
  'projectId',
  'areaId',
]) {}

/** Each allows for the other filters that are in use. */
export class TaskCounts {
  @ApiProperty({ type: FilterCounts })
  project: FilterCounts;

  @ApiProperty({ type: FilterCounts })
  area: FilterCounts;
}
