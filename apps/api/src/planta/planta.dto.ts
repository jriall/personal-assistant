import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export const PlantaStatus = {
  not_connected: 'not_connected',
  connected: 'connected',
  rejected: 'rejected',
} as const;
export type PlantaStatus = (typeof PlantaStatus)[keyof typeof PlantaStatus];

export class PlantaConnection {
  @ApiProperty({
    enum: PlantaStatus,
    enumName: 'PlantaStatus',
    description:
      '`rejected` if Planta stopped accepting the connection, so it needs a new code',
  })
  status: PlantaStatus;
}

export class ConnectPlanta {
  @ApiProperty({
    minLength: 6,
    maxLength: 200,
    description:
      'A code from https://getplanta.com/apps/manage, which works once. Replaces any connection that there is',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(6, 200)
  code: string;
}
