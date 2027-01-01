import { Module } from '@nestjs/common';
import { AreaSuggestionsModule } from '../area-suggestions/area-suggestions.module.js';
import { AreasModule } from '../areas/areas.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { BirthdaysModule } from '../birthdays/birthdays.module.js';
import { BooksModule } from '../books/books.module.js';
import { NotesModule } from '../notes/notes.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { SearchModule } from '../search/search.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { AreaTools } from './area-tools.service.js';
import { BirthdayTools } from './birthday-tools.service.js';
import { BookTools } from './book-tools.service.js';
import { McpMetadataController } from './mcp-metadata.controller.js';
import { McpController } from './mcp.controller.js';
import { NamesService } from './names.service.js';
import { NoteTools } from './note-tools.service.js';
import { ProjectTools } from './project-tools.service.js';
import { SearchTools } from './search-tools.service.js';
import { TaskTools } from './task-tools.service.js';

@Module({
  imports: [
    AuthModule,
    OAuthModule,
    TasksModule,
    ProjectsModule,
    AreasModule,
    AreaSuggestionsModule,
    NotesModule,
    BooksModule,
    BirthdaysModule,
    SearchModule,
  ],
  controllers: [McpController, McpMetadataController],
  providers: [
    TaskTools,
    ProjectTools,
    AreaTools,
    NoteTools,
    BookTools,
    BirthdayTools,
    SearchTools,
    NamesService,
  ],
})
export class McpModule {}
