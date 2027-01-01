import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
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
import { AreaSuggestion, SuggestArea } from './area-suggestion.dto.js';
import { AreaSuggestionsService } from './area-suggestions.service.js';

@ApiTags('area-suggestions')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('area-suggestions')
export class AreaSuggestionsController {
  constructor(private readonly suggestions: AreaSuggestionsService) {}

  // Not a GET, because Cloud Run logs addresses, and this has a title.
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Suggest an area for a new task, from its title',
    description:
      'Claude chooses from the areas that are not archived. The title and the areas’ names and descriptions are sent to Anthropic, and the title is not saved. Succeeds even when Claude cannot be asked.',
  })
  @ApiOkResponse({ type: AreaSuggestion })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  async suggest(
    @CurrentSession() { user }: Session,
    @Body() input: SuggestArea,
  ): Promise<AreaSuggestion> {
    return { areaId: await this.suggestions.suggest(user.id, input) };
  }
}
