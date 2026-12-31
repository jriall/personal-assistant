import { Controller, Get, Header } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { requestContext } from '../request-context/request-context.js';
import { MorningBriefing } from './morning-briefing.dto.js';
import { MorningBriefingService } from './morning-briefing.service.js';

@ApiTags('morning-briefing')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('morning-briefing')
export class MorningBriefingController {
  constructor(private readonly briefing: MorningBriefingService) {}

  @Get()
  // It can repeat events, which are never saved, even by the browser.
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get a few sentences about what is easy to miss today',
    description:
      'Written by Claude once a day, for the time zone in the Time-Zone header or else the user’s own. Usually ready, but the first request of the day can take several seconds.',
  })
  @ApiOkResponse({ type: MorningBriefing })
  async get(@CurrentSession() { user }: Session): Promise<MorningBriefing> {
    const timeZone = requestContext().deviceTimeZone ?? user.timeZone;
    return { text: await this.briefing.get(user.id, timeZone) };
  }
}
