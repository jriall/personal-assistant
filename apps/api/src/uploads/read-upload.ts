import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import type { Request, Response } from 'express';
import multer, { MulterError } from 'multer';

export type Upload = {
  content: Buffer;
  /** The form's other fields, which have not been checked. */
  fields: object;
};

/** Enough for a name of 255 characters, which can take 4 bytes each. */
const FIELD_BYTES_MAX = 1024;

/**
 * Makes a function that reads the file in a form upload, giving up as soon as it
 * is too large.
 */
export function uploadReader(
  bytesMax: number,
  messages: { tooLarge: string; invalid: string },
  /** How many fields the form can have besides the file. */
  fields = 0,
) {
  const readForm = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: bytesMax,
      files: 1,
      fields,
      fieldSize: FIELD_BYTES_MAX,
    },
  }).single('file');
  return (request: Request, response: Response) =>
    new Promise<Upload>((resolve, reject) => {
      readForm(request, response, (error: unknown) => {
        if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
          reject(new PayloadTooLargeException(messages.tooLarge));
        } else if (error || !request.file) {
          reject(new BadRequestException(messages.invalid));
        } else {
          resolve({
            content: request.file.buffer,
            fields: { ...(request.body as object) },
          });
        }
      });
    });
}
