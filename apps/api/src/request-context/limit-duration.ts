import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/** What Cloud Run allowed every request until attachments needed longer. */
export const DURATION_MAX = 30_000;

const logger = new Logger('LimitDuration');

/**
 * Adding an attachment has the 60 seconds that Cloud Run allows, because the
 * file can take that long to arrive.
 */
const canTakeLonger = ({ method, path }: Request) =>
  method === 'PUT' && /^\/attachments\/[^/]+$/.test(path);

/**
 * Ends any other request that takes too long, so that a stalled connection does
 * not keep an instance billable. Cloud Run can only limit a whole service.
 */
export function limitDuration(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  if (!canTakeLonger(request)) {
    const timer = setTimeout(() => {
      logger.warn('A request was ended because it took over 30 seconds');
      // Not a reply, because the upload would go on, and whatever is still
      // working on the request would then fail when it tried to reply as well.
      request.socket.destroy();
    }, DURATION_MAX);
    response.once('close', () => clearTimeout(timer));
  }
  next();
}
