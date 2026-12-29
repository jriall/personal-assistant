import { Module } from '@nestjs/common';
import { AreasModule } from '../areas/areas.module.js';
import { PlaceService } from './place.service.js';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';

@Module({
  imports: [AreasModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, PlaceService],
  exports: [ProjectsService, PlaceService],
})
export class ProjectsModule {}
