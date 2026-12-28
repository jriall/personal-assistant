import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import type { Request, Response } from 'express';
import multer, { MulterError } from 'multer';

/** The web app's server cuts off requests over 10 MB without an error. */
const SIZE_MAX = 8 * 1024 * 1024;

const readForm = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: SIZE_MAX, files: 1, fields: 0 },
}).single('file');

/** Reads the file in a form upload, giving up as soon as it is too large. */
export const readUpload = (request: Request, response: Response) =>
  new Promise<Buffer>((resolve, reject) => {
    readForm(request, response, (error: unknown) => {
      if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
        reject(new PayloadTooLargeException('Images can be up to 8 MB'));
      } else if (error || !request.file) {
        reject(new BadRequestException('Send one image, as a form’s “file”'));
      } else {
        resolve(request.file.buffer);
      }
    });
  });
