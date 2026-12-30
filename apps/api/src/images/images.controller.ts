import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { UploadItem } from '../uploads/upload-item.js';
import { uploadReader } from '../uploads/read-upload.js';
import { Image, ImageLinks } from './image.dto.js';
import { ImagesService } from './images.service.js';

/** The web app's server cuts off requests over 10 MB without an error. */
const readUpload = uploadReader(8 * 1024 * 1024, {
  tooLarge: 'Images can be up to 8 MB',
  invalid: 'Send one image, as a form’s “file”',
});

@ApiTags('images')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('images')
export class ImagesController {
  constructor(private readonly images: ImagesService) {}

  @Put(':id')
  @ApiOperation({
    summary: 'Add an image to an item',
    description:
      'The app chooses the ID, and can safely try again with the same one. Takes a still JPEG, PNG or WebP image of up to 8 MB and 50 megapixels. Only one image can be added at a time.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOkResponse({ type: Image })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({
    type: ApiError,
    description: 'The item has 20 images, or the ID is already used',
  })
  @ApiPayloadTooLargeResponse({ type: ApiError })
  @ApiTooManyRequestsResponse({
    type: ApiError,
    description: 'Another image is being added',
  })
  add(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() item: UploadItem,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Image> {
    return this.images.add(userId, id, item, () =>
      readUpload(request, response),
    );
  }

  @Get('links')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get links to all the images of an item',
    description:
      'Anyone who has a link can see the image until it expires, so do not store or log them.',
  })
  @ApiOkResponse({ type: ImageLinks })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  link(
    @CurrentSession() { userId }: Session,
    @Query() item: UploadItem,
  ): Promise<ImageLinks> {
    return this.images.link(userId, item);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an image' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  delete(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.images.delete(userId, id);
  }
}
