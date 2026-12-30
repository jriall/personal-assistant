import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

/**
 * Lets one upload be handled at a time, because each is held in memory. Only
 * about this process, whose memory it protects.
 */
@Injectable()
export class UploadQueue {
  private isBusy = false;

  /** Refuses instead of waiting, so that the app decides when to try again. */
  async run<Result>(handle: () => Promise<Result>): Promise<Result> {
    if (this.isBusy) {
      throw new HttpException(
        'Another image is being added. Try again in a moment',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    this.isBusy = true;
    try {
      return await handle();
    } finally {
      this.isBusy = false;
    }
  }
}
