import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { BookCoverRunsGuard } from './book-cover-runs.guard.js';
import { BookCoversService } from './book-covers.service.js';

/**
 * Called by Cloud Scheduler every hour. Public only so that it does not need a
 * session, which a schedule cannot have: its own guard decides who may use it.
 * It takes no input and returns nothing, and is not in the OpenAPI spec because
 * no app uses it.
 */
@Public()
@UseGuards(BookCoverRunsGuard)
@ApiExcludeController()
@Controller('book-covers/runs')
export class BookCoverRunsController {
  constructor(private readonly bookCovers: BookCoversService) {}

  @Post()
  @HttpCode(204)
  async run(): Promise<void> {
    await this.bookCovers.run();
  }
}
