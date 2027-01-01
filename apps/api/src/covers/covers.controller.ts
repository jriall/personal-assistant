import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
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
import { uploadReader } from '../uploads/read-upload.js';
import {
  Cover,
  CoverItem,
  CoverLink,
  ListCoverLinks,
  SmallCoverLinks,
  UpdateCover,
} from './cover.dto.js';
import { CoversService } from './covers.service.js';

const readUpload = uploadReader(8 * 1024 * 1024, {
  tooLarge: 'Covers can be up to 8 MB',
  invalid: 'Send one image, as a form’s “file”',
});

@ApiTags('covers')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('covers')
export class CoversController {
  constructor(private readonly covers: CoversService) {}

  @Put(':id')
  @ApiOperation({
    summary: 'Add a cover to an item, replacing any other',
    description:
      'The app chooses the ID, and can safely try again with the same one. The old cover stays until the new one is saved. Takes a still JPEG, PNG or WebP image of up to 8 MB and 50 megapixels. Only one cover, image or attachment can be added at a time.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOkResponse({ type: Cover })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  @ApiConflictResponse({
    type: ApiError,
    description:
      'The ID is already used, including by a cover that was replaced',
  })
  @ApiPayloadTooLargeResponse({ type: ApiError })
  @ApiTooManyRequestsResponse({
    type: ApiError,
    description: 'Another file is being added',
  })
  add(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() item: CoverItem,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Cover> {
    return this.covers.add(userId, id, item, () =>
      readUpload(request, response),
    );
  }

  @Get('links')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get links to the smaller copies of several covers, for a list',
    description:
      'Anyone who has a link can see the cover until it expires, so do not store or log them.',
  })
  @ApiOkResponse({ type: SmallCoverLinks })
  @ApiBadRequestResponse({ type: ApiError })
  linkMany(
    @CurrentSession() { userId }: Session,
    @Query() { ids }: ListCoverLinks,
  ): Promise<SmallCoverLinks> {
    return this.covers.linkMany(userId, ids);
  }

  @Get(':id/link')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get links to a cover',
    description:
      'Anyone who has a link can see the cover until it expires, so do not store or log them.',
  })
  @ApiOkResponse({ type: CoverLink })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  link(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CoverLink> {
    return this.covers.link(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Move a cover up or down' })
  @ApiOkResponse({ type: Cover })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateCover,
  ): Promise<Cover> {
    return this.covers.update(userId, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a cover' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  delete(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.covers.delete(userId, id);
  }
}
