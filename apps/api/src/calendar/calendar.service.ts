import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { today } from '../validation/today.js';
import type { Calendar } from './calendar.dto.js';
import {
  GoogleCalendarError,
  listGoogleEvents,
  type GOOGLE,
} from './google-calendar.js';

/** Where Google is. Overridden in tests, which run their own. */
export const GOOGLE_CALENDAR = Symbol('GOOGLE_CALENDAR');

/**
 * Reads the shared calendar. What it holds is only ever passed on to the apps:
 * never save, log or record it, or let Claude read it.
 */
@Injectable()
export class CalendarService {
  private readonly logger = new Logger(CalendarService.name);
  private readonly calendarId?: string;

  constructor(
    config: ConfigService<Env, true>,
    @Inject(GOOGLE_CALENDAR) private readonly google: typeof GOOGLE,
  ) {
    this.calendarId = config.get('CALENDAR_ID', { infer: true });
  }

  /**
   * The events of today and the next 7 days. The apps divide them into days,
   * because those depend on where the device is, so there is a day more at each
   * end.
   */
  async get(timeZone: string): Promise<Calendar> {
    if (!this.calendarId) return { status: 'off', events: [] };
    const from = new Date(today(timeZone));
    from.setUTCDate(from.getUTCDate() - 1);
    const to = new Date(from);
    to.setUTCDate(to.getUTCDate() + 10);
    try {
      const events = await listGoogleEvents(
        this.calendarId,
        from,
        to,
        this.google,
      );
      return { status: 'on', events };
    } catch (error) {
      if (!(error instanceof GoogleCalendarError)) throw error;
      // Not a failed request, because the API itself works, and the alert for
      // that would send an email.
      this.logger.error(error.message);
      return { status: 'unavailable', events: [] };
    }
  }
}
