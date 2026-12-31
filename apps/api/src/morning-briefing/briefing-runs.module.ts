import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BriefingRunsController } from './briefing-runs.controller.js';
import { MorningBriefingModule } from './morning-briefing.module.js';

/** Only used when a service account is allowed to run it. See `app.module.ts`. */
@Module({
  imports: [AuthModule, MorningBriefingModule],
  controllers: [BriefingRunsController],
})
export class BriefingRunsModule {}
