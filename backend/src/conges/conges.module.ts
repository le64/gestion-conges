
import { Module } from '@nestjs/common';
import { CongesService } from './conges.service.js';
import { CongesController } from './conges.controller.js';

@Module({
  controllers: [CongesController],
  providers: [CongesService],
})
export class CongesModule {}
