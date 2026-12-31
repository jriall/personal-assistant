import {
  ForbiddenException,
  Injectable,
  type CanActivate,
} from '@nestjs/common';
import { requestContext } from '../request-context/request-context.js';

/** Only phones have a push address, so a browser's session cannot be given one. */
@Injectable()
export class AndroidOnlyGuard implements CanActivate {
  canActivate(): boolean {
    if (requestContext().source === 'android') return true;
    throw new ForbiddenException('Only the Android app may do this');
  }
}
