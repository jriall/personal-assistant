import { Module } from '@nestjs/common';
import { PlantaApi } from './planta-api.js';
import { PlantaController } from './planta.controller.js';
import { PlantaService } from './planta.service.js';

@Module({
  controllers: [PlantaController],
  providers: [PlantaApi, PlantaService],
  exports: [PlantaService],
})
export class PlantaModule {}
