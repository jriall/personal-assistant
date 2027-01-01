import { Injectable } from '@nestjs/common';
import { BirthdaysService } from '../birthdays/birthdays.service.js';
import { CalendarService } from '../calendar/calendar.service.js';
import { EventsService } from '../events/events.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TasksService } from '../tasks/tasks.service.js';
import { today } from '../validation/today.js';
import { BriefingWriter } from './briefing-writer.js';
import { describeDay } from './describe-day.js';
import { morningBriefingRequestedEvent } from './morning-briefing-events.js';

/** It is shown from the first hour until the second. */
const FROM_HOUR = 5;
const UNTIL_HOUR = 18;

const DAY = 24 * 60 * 60 * 1000;

/**
 * How long after asking Claude a failure stops visits from asking again. It
 * does not grow, because that could hide the briefing for much of the morning
 * after a short outage.
 */
const PAUSE = 10 * 60 * 1000;

/** Undefined if it could not be written, so that a later visit tries again. */
type Written = string | null | undefined;

interface Kept {
  date: string;
  /** Not finished while Claude is writing it, so that others can wait for it. */
  text: Promise<Written>;
}

/**
 * Writes one briefing a day, and keeps it only in memory, because it can repeat
 * events from the calendar. Losing it is fine: the next visit writes another.
 */
@Injectable()
export class MorningBriefingService {
  /** By user and time zone. */
  private readonly kept = new Map<string, Kept>();

  /**
   * When Claude was last asked, by user and time zone. There is one for each
   * time zone at most, so none is ever removed.
   */
  private readonly askedAt = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly calendar: CalendarService,
    private readonly birthdays: BirthdaysService,
    private readonly tasks: TasksService,
    private readonly writer: BriefingWriter,
  ) {}

  /** Today's briefing, written now if it has not been. Null if there is none. */
  async get(userId: string, timeZone: string): Promise<string | null> {
    const now = new Date();
    const hour = hourIn(timeZone, now);
    if (!this.writer.isOn || hour < FROM_HOUR || hour >= UNTIL_HOUR) {
      return null;
    }
    const date = today(timeZone, now);
    const key = `${userId} ${toUsualName(timeZone)}`;
    const kept = this.kept.get(key);
    if (kept?.date === date) return (await kept.text) ?? null;
    // None is kept, so if Claude was asked just now, that failed.
    const askedAt = this.askedAt.get(key);
    if (askedAt !== undefined && now.getTime() - askedAt < PAUSE) return null;

    // Today's can still be shown in a time zone where it is a day earlier.
    this.forgetBefore(today(timeZone, new Date(now.getTime() - DAY)));
    const writing = { date, text: this.write(userId, timeZone, now, key) };
    this.kept.set(key, writing);
    let text: Written;
    try {
      text = await writing.text;
    } finally {
      if (text === undefined && this.kept.get(key) === writing) {
        this.kept.delete(key);
      }
    }
    return text ?? null;
  }

  /** Writes it before anyone asks, in each user's own time zone. */
  async writeForEveryone(): Promise<void> {
    const users = await this.prisma.user.findMany({
      select: { id: true, timeZone: true },
    });
    for (const { id, timeZone } of users) await this.get(id, timeZone);
  }

  private async write(
    userId: string,
    timeZone: string,
    now: Date,
    key: string,
  ): Promise<Written> {
    const [calendar, birthdays, tasks] = await Promise.all([
      this.calendar.get(timeZone),
      this.birthdays.list(userId, timeZone, { view: 'active' }),
      // Every open one that is late, or due within more days than are needed.
      this.tasks.list(userId, timeZone, { view: 'due_soon' }),
    ]);
    // Without the events, it could say that a busy day is free.
    if (calendar.status === 'unavailable') return undefined;
    const day = describeDay({
      now,
      timeZone,
      events: calendar.events,
      birthdays: birthdays.items,
      tasks: tasks.items,
    });
    // There is nothing to ask about.
    if (day.eventCount + day.birthdayCount + day.taskCount === 0) return null;
    this.askedAt.set(key, Date.now());
    const reply = await this.writer.write(day.text);
    await this.events.record(
      this.prisma,
      userId,
      morningBriefingRequestedEvent(day, reply),
    );
    return reply.outcome === 'nothing' ? null : (reply.text ?? undefined);
  }

  /** Such as those from a time zone that the user has left. */
  private forgetBefore(date: string) {
    for (const [key, kept] of this.kept) {
      if (kept.date < date) this.kept.delete(key);
    }
  }
}

const hourIn = (timeZone: string, now: Date) =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now),
  );

/** One place can have two names, such as Asia/Calcutta and Asia/Kolkata. */
const toUsualName = (timeZone: string) =>
  new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone;
