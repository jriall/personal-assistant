import { Module } from '@nestjs/common';
import { UploadQueue } from './upload-queue.js';

/** What everything that takes files has in common. */
@Module({ providers: [UploadQueue], exports: [UploadQueue] })
export class UploadsModule {}
