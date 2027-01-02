import { Module } from '@nestjs/common';
import { PlantaModule } from '../planta/planta.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [PlantaModule, TasksModule],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
