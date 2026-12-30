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
import { Calendar } from './calendar.dto.js';
import { CalendarService } from './calendar.service.js';

@ApiTags('calendar')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  // Events are never saved, which includes the browser's own cache.
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: "List the shared calendars' events for today and the next 7 days",
    description:
      'The soonest first. There can be some from just before and after, because the days depend on where the device is.',
  })
  @ApiOkResponse({ type: Calendar })
  get(@CurrentSession() { user }: Session): Promise<Calendar> {
    return this.calendar.get(user.timeZone);
  }
}
