import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import type { Request, Response } from 'express';
import multer, { MulterError } from 'multer';

/**
 * Makes a function that reads the file in a form upload, giving up as soon as it
 * is too large.
 */
export function uploadReader(
  bytesMax: number,
  messages: { tooLarge: string; invalid: string },
) {
  const readForm = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: bytesMax, files: 1, fields: 0 },
  }).single('file');
  return (request: Request, response: Response) =>
    new Promise<Buffer>((resolve, reject) => {
      readForm(request, response, (error: unknown) => {
        if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
          reject(new PayloadTooLargeException(messages.tooLarge));
        } else if (error || !request.file) {
          reject(new BadRequestException(messages.invalid));
        } else {
          resolve(request.file.buffer);
        }
      });
    });
}
