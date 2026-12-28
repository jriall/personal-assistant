import { Module } from '@nestjs/common';
import { ImageStorage } from './image-storage.js';
import { ImagesController } from './images.controller.js';
import { ImagesService } from './images.service.js';

@Module({
  controllers: [ImagesController],
  providers: [ImagesService, ImageStorage],
})
export class ImagesModule {}
