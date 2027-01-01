import { Module } from '@nestjs/common';
import { AreaSuggester } from './area-suggester.js';
import { AreaSuggestionsController } from './area-suggestions.controller.js';
import { AreaSuggestionsService } from './area-suggestions.service.js';

@Module({
  controllers: [AreaSuggestionsController],
  providers: [AreaSuggester, AreaSuggestionsService],
  exports: [AreaSuggestionsService],
})
export class AreaSuggestionsModule {}
