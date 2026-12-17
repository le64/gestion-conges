
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ServicesService } from './services.service.js';
import { Post, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { CreateSubstituteDto } from './dto/create-substitute.dto.js';

@ApiTags('Services')
@Controller('services')
export class ServicesController {
    constructor(private readonly servicesService: ServicesService) { }

    @Get()
    findAll() {
        return this.servicesService.findAll();
    }

    @Get('agents')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    findMyServiceAgents(@CurrentUser() user: { userId: string }) {
        return this.servicesService.findMyServiceAgents(user.userId);
    }
    @Get('remplacants')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    findMySubstitutes(@CurrentUser() user: { userId: string }) {
        return this.servicesService.findMySubstitutes(user.userId);
    }

    @Post('remplacants')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    assignSubstitute (@CurrentUser() user: { userId: string },
    @Body() body: CreateSubstituteDto,) {
        return this.servicesService.assignSubstitute(user.userId, body);
    }
}
