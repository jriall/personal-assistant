import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { AndroidOnlyGuard } from './android-only.guard.js';
import { PushTest, SavePushAddress } from './push-address.dto.js';
import { PushService } from './push.service.js';

const TEST_LIFETIME = 5 * 60 * 1000;

/** The address is only ever in the body, because Cloud Run logs addresses. */
@ApiTags('push-address')
@ApiUnauthorizedResponse({ type: ApiError })
@ApiForbiddenResponse({ type: ApiError })
@UseGuards(AndroidOnlyGuard)
@Controller('push-address')
export class PushAddressController {
  constructor(private readonly push: PushService) {}

  @Put()
  @HttpCode(204)
  @ApiOperation({
    summary: 'Turn on push notifications for this phone',
    description: 'Send it again whenever the app starts or it changes.',
  })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiError })
  save(
    @CurrentSession() { id, userId }: Session,
    @Body() { address }: SavePushAddress,
  ): Promise<void> {
    return this.push.saveAddress(userId, id, address);
  }

  @Delete()
  @HttpCode(204)
  @ApiOperation({ summary: 'Turn off push notifications for this phone' })
  @ApiNoContentResponse()
  remove(@CurrentSession() { id }: Session): Promise<void> {
    return this.push.removeAddress(id);
  }

  /**
   * Succeeds even when Google fails, because the API itself works, and failed
   * requests count towards the alert for API errors.
   */
  @Post('test')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send a test notification to this phone' })
  @ApiOkResponse({ type: PushTest })
  async test(
    @CurrentSession() { id, pushAddress }: Session,
  ): Promise<PushTest> {
    if (!pushAddress) return { status: 'turned_off' };
    const { accepted, failed } = await this.push.sendTo([{ id, pushAddress }], {
      title: 'Notifications work on this phone',
      category: 'habits',
      screen: 'home',
      tag: 'test',
      expiresAt: new Date(Date.now() + TEST_LIFETIME),
    });
    if (accepted) return { status: 'sent' };
    return { status: failed ? 'failed' : 'turned_off' };
  }
}
