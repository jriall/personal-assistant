import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { OccurrencesModule } from './occurrences.module.js';
import { RecurringTasksController } from './recurring-tasks.controller.js';
import { RecurringTasksService } from './recurring-tasks.service.js';

@Module({
  imports: [ProjectsModule, OccurrencesModule],
  controllers: [RecurringTasksController],
  providers: [RecurringTasksService],
})
export class RecurringTasksModule {}
