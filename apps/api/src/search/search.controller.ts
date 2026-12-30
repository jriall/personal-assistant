import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { Search, SearchResults } from './search.dto.js';
import { SearchService } from './search.service.js';

@ApiTags('search')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('search')
export class SearchController {
  constructor(private readonly searches: SearchService) {}

  // Not a GET, because Cloud Run logs addresses, and what the user searches for
  // is as private as what it finds.
  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Search tasks, projects, areas, books and notes',
    description:
      'Finds items with every word in the title, author, description or names of attachments, including finished and archived ones. If there are none, finds titles and authors with similar words. The best matches come first.',
  })
  @ApiOkResponse({ type: SearchResults })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  search(
    @CurrentSession() { userId }: Session,
    @Body() input: Search,
  ): Promise<SearchResults> {
    return this.searches.search(userId, input, { withAttachments: true });
  }
}
