import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BookCoverRunsController } from './book-cover-runs.controller.js';
import { BookCoversModule } from './book-covers.module.js';

/** Only used when a service account is allowed to run it. See `app.module.ts`. */
@Module({
  imports: [AuthModule, BookCoversModule],
  controllers: [BookCoverRunsController],
})
export class BookCoverRunsModule {}
