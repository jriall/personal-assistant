import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function createOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Personal assistant API')
    .setVersion('0.0.0')
    .addBearerAuth()
    .addSecurityRequirements('bearer')
    .addGlobalParameters({
      name: 'Time-Zone',
      in: 'header',
      required: false,
      description:
        "The device's IANA time zone, for the history of events and the morning briefing, whose day and times are the device's. Anything else is ignored.",
      schema: { type: 'string', example: 'Europe/London' },
    })
    .build();
  return SwaggerModule.createDocument(app, config);
}
