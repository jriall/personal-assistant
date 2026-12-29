import { Module } from '@nestjs/common';
import { OccurrencesService } from './occurrences.service.js';

@Module({
  providers: [OccurrencesService],
  exports: [OccurrencesService],
})
export class OccurrencesModule {}
