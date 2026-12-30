import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiError } from '../errors/api-error.js';
import { Weather, WeatherLocation } from './weather.dto.js';
import { WeatherService } from './weather.service.js';

@ApiTags('weather')
@ApiUnauthorizedResponse({ type: ApiError })
@Controller('weather')
export class WeatherController {
  constructor(private readonly weather: WeatherService) {}

  // Not a GET, because Cloud Run logs addresses, and this has a location.
  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Get the weather somewhere, now and for the rest of the day',
    description:
      'The location is rounded, sent to Open-Meteo without anything about the user, and not saved.',
  })
  @ApiOkResponse({ type: Weather })
  @ApiBadRequestResponse({ type: ApiError })
  @ApiForbiddenResponse({ type: ApiError })
  @ApiServiceUnavailableResponse({
    type: ApiError,
    description: 'Open-Meteo did not answer',
  })
  find(@Body() location: WeatherLocation): Promise<Weather> {
    return this.weather.find(location);
  }
}
