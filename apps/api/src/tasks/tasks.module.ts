import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { OccurrencesModule } from '../recurring-tasks/occurrences.module.js';
import { TasksController } from './tasks.controller.js';
import { TasksService } from './tasks.service.js';

@Module({
  imports: [ProjectsModule, OccurrencesModule],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
