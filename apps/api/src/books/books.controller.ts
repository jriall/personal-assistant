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
  CreateBook,
  ListBooks,
  Book,
  BookList,
  UpdateBook,
} from './book.dto.js';
import { BooksService } from './books.service.js';

@ApiTags('books')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('books')
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Post()
  @ApiOperation({ summary: 'Create a book' })
  @ApiCreatedResponse({ type: Book })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  create(
    @CurrentSession() { userId, user }: Session,
    @Body() input: CreateBook,
  ): Promise<Book> {
    return this.books.create(userId, user.timeZone, input);
  }

  @Get()
  @ApiOperation({
    summary: 'List books, optionally sorted and limited to a view or area',
    description:
      'Unless a sort is given, Reading is sorted by most recently started and Read by most recently finished. Everything else is newest first.',
  })
  @ApiOkResponse({ type: BookList })
  @ApiBadRequestResponse({ type: ApiError })
  async list(
    @CurrentSession() { userId }: Session,
    @Query() query: ListBooks,
  ): Promise<BookList> {
    return { items: await this.books.list(userId, query) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a book, even if it is archived' })
  @ApiOkResponse({ type: Book })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  get(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Book> {
    return this.books.get(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a book' })
  @ApiOkResponse({ type: Book })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId, user }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateBook,
  ): Promise<Book> {
    return this.books.update(userId, user.timeZone, id, input);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({ summary: 'Archive a book' })
  @ApiOkResponse({ type: Book })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Book> {
    return this.books.archive(userId, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore an archived book' })
  @ApiOkResponse({ type: Book })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Book> {
    return this.books.restore(userId, id);
  }
}
