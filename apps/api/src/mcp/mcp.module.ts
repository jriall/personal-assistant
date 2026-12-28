import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { McpMetadataController } from './mcp-metadata.controller.js';
import { McpController } from './mcp.controller.js';
import { TaskTools } from './task-tools.service.js';

@Module({
  imports: [AuthModule, OAuthModule, TasksModule],
  controllers: [McpController, McpMetadataController],
  providers: [TaskTools],
})
export class McpModule {}
