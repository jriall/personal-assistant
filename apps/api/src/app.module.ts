import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { ConditionalModule, ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { AreaSuggestionsModule } from './area-suggestions/area-suggestions.module.js';
import { AreasModule } from './areas/areas.module.js';
import { AttachmentsModule } from './attachments/attachments.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BirthdaysModule } from './birthdays/birthdays.module.js';
import { BookCoverRunsModule } from './book-covers/book-cover-runs.module.js';
import { BookCoversModule } from './book-covers/book-covers.module.js';
import { BooksModule } from './books/books.module.js';
import { CalendarModule } from './calendar/calendar.module.js';
import { validateEnv } from './config/env.js';
import { ApiExceptionFilter } from './errors/api-exception.filter.js';
import { createValidationPipe } from './errors/validation.js';
import { EventsModule } from './events/events.module.js';
import { rememberRequest } from './request-context/request-context.js';
import { HabitsModule } from './habits/habits.module.js';
import { HealthController } from './health/health.controller.js';
import { CoversModule } from './covers/covers.module.js';
import { ImagesModule } from './images/images.module.js';
import { rememberTrace } from './logging/request-trace.js';
import { McpModule } from './mcp/mcp.module.js';
import { BriefingRunsModule } from './morning-briefing/briefing-runs.module.js';
import { MorningBriefingModule } from './morning-briefing/morning-briefing.module.js';
import { NotesModule } from './notes/notes.module.js';
import { NotificationChecksModule } from './notifications/notification-checks.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PlantaModule } from './planta/planta.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { PushModule } from './push/push.module.js';
import { RecurringTasksModule } from './recurring-tasks/recurring-tasks.module.js';
import { RemindersModule } from './reminders/reminders.module.js';
import { SearchModule } from './search/search.module.js';
import { TasksModule } from './tasks/tasks.module.js';
import { TracingShutdown } from './tracing/tracing-shutdown.js';
import { WeatherModule } from './weather/weather.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    EventsModule,
    AuthModule,
    AreasModule,
    AreaSuggestionsModule,
    ProjectsModule,
    TasksModule,
    RecurringTasksModule,
    BooksModule,
    NotesModule,
    BirthdaysModule,
    HabitsModule,
    NotificationsModule,
    CalendarModule,
    MorningBriefingModule,
    SearchModule,
    ImagesModule,
    CoversModule,
    BookCoversModule,
    AttachmentsModule,
    WeatherModule,
    PlantaModule,
    PushModule,
    ConditionalModule.registerWhen(
      McpModule,
      ({ MCP_ENABLED }) => MCP_ENABLED === 'true',
      { debug: false },
    ),
    ConditionalModule.registerWhen(
      NotificationChecksModule,
      ({ NOTIFICATION_CHECKS_ACCOUNT }) => !!NOTIFICATION_CHECKS_ACCOUNT,
      { debug: false },
    ),
    ConditionalModule.registerWhen(
      BriefingRunsModule,
      ({ MORNING_BRIEFING_ACCOUNT }) => !!MORNING_BRIEFING_ACCOUNT,
      { debug: false },
    ),
    ConditionalModule.registerWhen(
      RemindersModule,
      ({ REMINDERS_ACCOUNT }) => !!REMINDERS_ACCOUNT,
      { debug: false },
    ),
    ConditionalModule.registerWhen(
      BookCoverRunsModule,
      ({ BOOK_COVERS_ACCOUNT }) => !!BOOK_COVERS_ACCOUNT,
      { debug: false },
    ),
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_PIPE, useFactory: createValidationPipe },
    TracingShutdown,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(rememberTrace, rememberRequest, cookieParser())
      .forRoutes('{*path}');
  }
}
