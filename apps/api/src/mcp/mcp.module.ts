import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module.js';
import { McpController } from './mcp.controller.js';
import { TaskTools } from './task-tools.service.js';

@Module({
  imports: [TasksModule],
  controllers: [McpController],
  providers: [TaskTools],
})
export class McpModule {}
