import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module.js';
import { AttachmentStorage } from './attachment-storage.js';
import { AttachmentsController } from './attachments.controller.js';
import { AttachmentsService } from './attachments.service.js';

@Module({
  imports: [UploadsModule],
  controllers: [AttachmentsController],
  providers: [AttachmentsService, AttachmentStorage],
})
export class AttachmentsModule {}
