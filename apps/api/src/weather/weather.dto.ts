import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Max, Min } from 'class-validator';

/** Where to find the weather for. Never save or log it. */
export class WeatherLocation {
  @ApiProperty({
    minimum: -90,
    maximum: 90,
    description: 'Rounded to one decimal place, which is about 10 km',
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({
    minimum: -180,
    maximum: 180,
    description: 'Rounded to one decimal place',
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;
}

export const WeatherCondition = {
  clear: 'clear',
  cloudy: 'cloudy',
  fog: 'fog',
  rain: 'rain',
  snow: 'snow',
  thunderstorm: 'thunderstorm',
} as const;
export type WeatherCondition =
  (typeof WeatherCondition)[keyof typeof WeatherCondition];

export class WeatherChange {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: 23,
    description: 'The hour that it starts, in the local time of the location',
  })
  hour: number;

  @ApiProperty({ enum: WeatherCondition, enumName: 'WeatherCondition' })
  condition: WeatherCondition;
}

export class Weather {
  @ApiProperty({
    type: 'integer',
    description: 'The temperature now, in degrees Celsius',
  })
  temperature: number;

  @ApiProperty({
    enum: WeatherCondition,
    enumName: 'WeatherCondition',
  })
  condition: WeatherCondition;

  @ApiProperty({ description: 'False when it is dark, for choosing a picture' })
  isDay: boolean;

  @ApiProperty({
    type: WeatherChange,
    nullable: true,
    description:
      'When it next starts or stops raining or snowing. Null if it does not for the rest of the day',
  })
  change: WeatherChange | null;
}
