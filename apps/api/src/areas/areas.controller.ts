import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { Area, AreaList, CreateArea, UpdateArea } from './area.dto.js';
import { AreasService } from './areas.service.js';

@ApiTags('areas')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('areas')
export class AreasController {
  constructor(private readonly areas: AreasService) {}

  @Post()
  @ApiOperation({ summary: 'Create an area' })
  @ApiCreatedResponse({ type: Area })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  create(
    @CurrentSession() { userId }: Session,
    @Body() input: CreateArea,
  ): Promise<Area> {
    return this.areas.create(userId, input);
  }

  @Get()
  @ApiOperation({
    summary: 'List all areas, including archived ones, newest first',
  })
  @ApiOkResponse({ type: AreaList })
  async list(@CurrentSession() { userId }: Session): Promise<AreaList> {
    return { items: await this.areas.list(userId) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an area, even if it is archived' })
  @ApiOkResponse({ type: Area })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  get(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Area> {
    return this.areas.get(userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename an area' })
  @ApiOkResponse({ type: Area })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  update(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateArea,
  ): Promise<Area> {
    return this.areas.update(userId, id, input);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Archive an area, leaving what is in it unchanged',
  })
  @ApiOkResponse({ type: Area })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  archive(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Area> {
    return this.areas.archive(userId, id);
  }

  @Post(':id/restore')
  @HttpCode(200)
  @ApiOperation({ summary: 'Restore an archived area' })
  @ApiOkResponse({ type: Area })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiNotFoundResponse({ type: ApiError })
  restore(
    @CurrentSession() { userId }: Session,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<Area> {
    return this.areas.restore(userId, id);
  }
}
