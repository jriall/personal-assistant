import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module.js';
import { ImageStorage } from './image-storage.js';
import { ImagesController } from './images.controller.js';
import { ImagesService } from './images.service.js';

@Module({
  imports: [UploadsModule],
  controllers: [ImagesController],
  providers: [ImagesService, ImageStorage],
  exports: [ImageStorage],
})
export class ImagesModule {}
