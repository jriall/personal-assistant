import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import {
  Project,
  ProjectCounts,
  ProjectList,
  CountProjects,
  CreateProject,
  ListProjects,
  UpdateProject,
} from './project.dto.js';
import { ProjectsService } from './projects.service.js';

@ApiTags('projects')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a project' })
  @ApiCreatedResponse({ type: Project })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  create(
    @CurrentSession() { userId }: Session,
    @Body() input: CreateProject,
  ): Promise<Project> {
    return this.projects.create(userId, input);
  }

  @Get()
  @ApiOperation({
    summary:
      'List projects, optionally limited by status, due date or area, newest first unless sorted',
  })
  @ApiOkResponse({ type: ProjectList })
  @ApiBadRequestResponse({ type: ApiError })
  list(
    @CurrentSession() { userId, user }: Session,
    @Query() query: ListProjects,
  ): Promise<ProjectList> {
    return this.projects.list(userId, user.timeZone, query);
  }

  // Before the route of a single item, which would read "counts" as an ID.
  @Get('counts')
  @ApiOperation({
    summary: 'Count the projects that each choice of each filter would list',
  })
  @ApiOkResponse({ type: ProjectCounts })
  @ApiBadRequestResponse({ type: ApiError })
  count(
    @CurrentSession() { userId, user }: Session,
    @Query() query: CountProjects,
  ): Promise<ProjectCounts> {
    return this.projects.count(userId, user.timeZone, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a project, even if it is archived' })
  @ApiOkResponse({ type: Project })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  get(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Project> {
    return this.projects.get(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a project, leaving its tasks unchanged' })
  @ApiOkResponse({ type: Project })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateProject,
  ): Promise<Project> {
    return this.projects.update(userId, id, input);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Archive a project, leaving what is in it unchanged',
  })
  @ApiOkResponse({ type: Project })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Project> {
    return this.projects.archive(userId, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore an archived project' })
  @ApiOkResponse({ type: Project })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Project> {
    return this.projects.restore(userId, id);
  }
}
