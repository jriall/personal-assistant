import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CurrentSession as Session } from '../auth/auth.guard.js';
import { CurrentSession } from '../auth/current-session.decorator.js';
import { ApiError } from '../errors/api-error.js';
import { ConnectPlanta, PlantaConnection } from './planta.dto.js';
import { PlantaService } from './planta.service.js';

@ApiTags('planta')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('planta/connection')
export class PlantaController {
  constructor(private readonly planta: PlantaService) {}

  @Get()
  @ApiOperation({ summary: 'Get whether Planta is connected' })
  @ApiOkResponse({ type: PlantaConnection })
  find(@CurrentSession() { userId }: Session): Promise<PlantaConnection> {
    return this.planta.find(userId);
  }

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Connect Planta, to be notified of plants that need care',
  })
  @ApiOkResponse({ type: PlantaConnection })
  @ApiBadRequestResponse({
    type: ApiError,
    description: 'Includes a code that Planta does not accept',
  })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiServiceUnavailableResponse({
    type: ApiError,
    description: 'Planta did not answer',
  })
  connect(
    @CurrentSession() { userId }: Session,
    @Body() { code }: ConnectPlanta,
  ): Promise<PlantaConnection> {
    return this.planta.connect(userId, code);
  }
}
