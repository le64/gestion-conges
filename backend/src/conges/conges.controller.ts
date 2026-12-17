
import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Delete,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

import { CongesService } from './conges.service.js';
import { CreateCongeDto } from './dto/create-conge.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Param, Patch } from '@nestjs/common';
import { DecisionCongeDto } from './dto/decision-conge.dto.js';

@ApiTags('Congés')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conges')
export class CongesController {
  constructor(private readonly congesService: CongesService) {}

  @Post()
  create(
    @Body() body: CreateCongeDto,
    @CurrentUser() user: any,
  ) {
    return this.congesService.create(body, user);
  }

  @Get('me')
  findMyRequests(@CurrentUser() user: any) {
    return this.congesService.findMyRequests(user.userId);
  }

  @Get('chef/pending')
  findPendingForChief(@CurrentUser() user: any) {
    return this.congesService.findPendingForChief(user);
  }

  @Get('rh/pending')
  findPendingForHR(@CurrentUser() user: any) {
    return this.congesService.findPendingForHR(user);
  }

  @Get('rh/approved')
  findApprovedForHR(@CurrentUser() user: any) {
    return this.congesService.findApprovedForHR(user);
  }

  @Get('rh/history')
  findDecisionHistoryForHR(@CurrentUser() user: any) {
    return this.congesService.findDecisionHistoryForHR(user);
  }

  @Patch(':id/decision-chef')
  decideByChief(
    @Param('id') id: string,
    @Body() body: DecisionCongeDto,
    @CurrentUser() user: any,
  ) {
    return this.congesService.decideByChief(id, body, user);
  }

  @Patch(':id/decision-rh')
  decideByHR(
    @Param('id') id: string,
    @Body() body: DecisionCongeDto,
    @CurrentUser() user: any,
  ) {
    return this.congesService.decideByHR(id, body, user);
  }

  @Delete(':id')
  cancelRequest(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ) {
    return this.congesService.cancelRequest(id, user);
  }


  @Patch(':id/interruption')
  interruptRequest(
    @Param('id') id: string,
    @Body('comment') comment: string,
    @CurrentUser() user: any,
  ) {
    return this.congesService.interruptRequest(
      id,
      comment,
      user,
    );
  }

  @Get('planning/service')
  getServicePlanning(@CurrentUser() user: any) {
    return this.congesService.getServicePlanning(user);
  }


  @Get('solde')
  getMyBalance(@CurrentUser() user: any) {
    return this.congesService.getMyBalance(user.userId);
  }


}
