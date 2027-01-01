import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { Book } from '../books/book.dto.js';
import { ApiError } from '../errors/api-error.js';
import {
  BookMatches,
  ChooseCover,
  CoverChoices,
  CoverPreview,
  FindBookMatches,
} from './book-cover.dto.js';
import { BookCoversService } from './book-covers.service.js';

const NOT_AVAILABLE = 'Open Library did not answer';

@ApiTags('book covers')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller()
export class BookCoversController {
  constructor(private readonly bookCovers: BookCoversService) {}

  // Not a GET, because Cloud Run logs addresses, and this has a title.
  @Post('book-covers/search')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Find books on Open Library by their title',
    description:
      'Sends Open Library the title, without anything about the user. Nothing is saved.',
  })
  @ApiOkResponse({ type: BookMatches })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiServiceUnavailableResponse({ type: ApiError, description: NOT_AVAILABLE })
  search(@Body() { title }: FindBookMatches): Promise<BookMatches> {
    return this.bookCovers.findMatches(title);
  }

  @Get('book-covers/previews/:coverId')
  @Header('Cache-Control', 'private, max-age=86400')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({
    summary: 'Get a picture of a cover from Open Library, to choose from',
  })
  @ApiProduces('image/jpeg')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiServiceUnavailableResponse({ type: ApiError, description: NOT_AVAILABLE })
  async preview(@Param() { coverId }: CoverPreview): Promise<StreamableFile> {
    return new StreamableFile(await this.bookCovers.preview(coverId), {
      type: 'image/jpeg',
    });
  }

  @Get('books/:id/cover-choices')
  @ApiOperation({
    summary: 'Find covers to choose from for a book',
    description: 'Sends Open Library the title and author of the book.',
  })
  @ApiOkResponse({ type: CoverChoices })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiServiceUnavailableResponse({ type: ApiError, description: NOT_AVAILABLE })
  choices(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CoverChoices> {
    return this.bookCovers.findChoices(userId, id);
  }

  @Put('books/:id/open-library-cover')
  @ApiOperation({
    summary: 'Use a cover from Open Library, replacing any other',
    description: 'The book’s cover is never changed automatically after this.',
  })
  @ApiOkResponse({ type: Book })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({
    type: ApiError,
    description:
      'The ID is already used, including by a cover that was replaced',
  })
  @ApiTooManyRequestsResponse({
    type: ApiError,
    description: 'Another file is being added',
  })
  @ApiServiceUnavailableResponse({ type: ApiError, description: NOT_AVAILABLE })
  choose(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ChooseCover,
  ): Promise<Book> {
    return this.bookCovers.choose(userId, id, input);
  }

  @Post('books/:id/find-cover')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Look for the cover of a book on Open Library now',
    description:
      'Sends Open Library the title and author. Returns the book, which is unchanged if it has a cover, the user removed it, none was found or Open Library did not answer.',
  })
  @ApiOkResponse({ type: Book })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  find(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Book> {
    return this.bookCovers.findNow(userId, id);
  }
}
