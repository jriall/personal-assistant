import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module.js';
import { CoversModule } from '../covers/covers.module.js';
import { BookCoversController } from './book-covers.controller.js';
import { BookCoversService } from './book-covers.service.js';
import { OpenLibrary } from './open-library.js';

@Module({
  imports: [BooksModule, CoversModule],
  controllers: [BookCoversController],
  providers: [BookCoversService, OpenLibrary],
  exports: [BookCoversService],
})
export class BookCoversModule {}
