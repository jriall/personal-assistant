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
  CountNotes,
  CreateNote,
  ListNotes,
  Note,
  NoteCounts,
  NoteList,
  UpdateNote,
} from './note.dto.js';
import { NotesService } from './notes.service.js';

@ApiTags('notes')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a note' })
  @ApiCreatedResponse({ type: Note })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  create(
    @CurrentSession() { userId }: Session,
    @Body() input: CreateNote,
  ): Promise<Note> {
    return this.notes.create(userId, input);
  }

  @Get()
  @ApiOperation({
    summary:
      'List notes, optionally sorted and limited to a view, project or area',
    description: 'Most recently updated first unless a sort is given.',
  })
  @ApiOkResponse({ type: NoteList })
  @ApiBadRequestResponse({ type: ApiError })
  list(
    @CurrentSession() { userId }: Session,
    @Query() query: ListNotes,
  ): Promise<NoteList> {
    return this.notes.list(userId, query);
  }

  // Before the route of a single item, which would read "counts" as an ID.
  @Get('counts')
  @ApiOperation({
    summary: 'Count the notes that each choice of each filter would list',
  })
  @ApiOkResponse({ type: NoteCounts })
  @ApiBadRequestResponse({ type: ApiError })
  count(
    @CurrentSession() { userId }: Session,
    @Query() query: CountNotes,
  ): Promise<NoteCounts> {
    return this.notes.count(userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a note, even if it is archived' })
  @ApiOkResponse({ type: Note })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  get(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Note> {
    return this.notes.get(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a note' })
  @ApiOkResponse({ type: Note })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateNote,
  ): Promise<Note> {
    return this.notes.update(userId, id, input);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({ summary: 'Archive a note' })
  @ApiOkResponse({ type: Note })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Note> {
    return this.notes.archive(userId, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore an archived note' })
  @ApiOkResponse({ type: Note })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Note> {
    return this.notes.restore(userId, id);
  }
}
