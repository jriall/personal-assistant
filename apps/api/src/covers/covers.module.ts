import { Module } from '@nestjs/common';
import { ImagesModule } from '../images/images.module.js';
import { UploadsModule } from '../uploads/uploads.module.js';
import { CoversController } from './covers.controller.js';
import { CoversService } from './covers.service.js';

@Module({
  imports: [ImagesModule, UploadsModule],
  controllers: [CoversController],
  providers: [CoversService],
  exports: [CoversService],
})
export class CoversModule {}
