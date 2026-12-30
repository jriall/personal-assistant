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
  Redirect,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiFoundResponse,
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
import { uploadReader } from '../uploads/read-upload.js';
import { UploadItem } from '../uploads/upload-item.js';
import { Attachment, AttachmentLink } from './attachment.dto.js';
import { AttachmentsService } from './attachments.service.js';

/** Cloud Run refuses requests over 32 MB. */
const readUpload = uploadReader(
  20 * 1024 * 1024,
  {
    tooLarge: 'Attachments can be up to 20 MB',
    invalid: 'Send a “name” and then one “file”, as a form',
  },
  1,
);

@ApiTags('attachments')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Put(':id')
  @ApiOperation({
    summary: 'Add an attachment to an item',
    description:
      'The app chooses the ID, and can safely try again with the same one. Takes a PDF of up to 20 MB. Only one attachment or image can be added at a time.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'file'],
      properties: {
        name: {
          type: 'string',
          maxLength: 255,
          description:
            'The name of the file, without folders. The name in the file’s own part is ignored',
        },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOkResponse({ type: Attachment })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({
    type: ApiError,
    description: 'The item has 20 attachments, or the ID is already used',
  })
  @ApiPayloadTooLargeResponse({ type: ApiError })
  @ApiTooManyRequestsResponse({
    type: ApiError,
    description: 'Another file is being added',
  })
  add(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() item: UploadItem,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Attachment> {
    return this.attachments.add(userId, id, item, () =>
      readUpload(request, response),
    );
  }

  @Get(':id/open')
  @Header('Cache-Control', 'no-store')
  @Redirect()
  @ApiOperation({
    summary: 'Open an attachment in a browser',
    description: 'Goes to a new link, which soon expires.',
  })
  @ApiFoundResponse({ description: 'Where the file is' })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  async open(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const { url } = await this.attachments.link(userId, id);
    return { url };
  }

  @Get(':id/link')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get a link to an attachment',
    description:
      'Anyone who has the link can see the file until it expires, so do not store or log it.',
  })
  @ApiOkResponse({ type: AttachmentLink })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  link(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AttachmentLink> {
    return this.attachments.link(userId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an attachment' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  delete(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.attachments.delete(userId, id);
  }
}
