
import {
    Body,
    Controller,
    Post,
    BadRequestException,
} from '@nestjs/common';

import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { Roles } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';
import { Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CurrentUser } from './current-user.decorator.js';


@ApiTags('Authentification')
@Controller('auth')
export class AuthController {
    constructor(
        private readonly authService: AuthService,
    ) { }

    @Post('register')
    register(@Body() body: RegisterDto) {
        if (!body.password || body.password.length < 8) {
            throw new BadRequestException(
                'Le mot de passe doit contenir au moins 8 caractères.',
            );
        }

        return this.authService.register(body);
    }

    @Post('login')
    login(@Body() body: LoginDto) {
        return this.authService.login(
            body.email,
            body.password,
        );
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    getProfile(@CurrentUser() user: any) {
        return user;
    }
    @Get('hr-test')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('HR_MANAGER')
    @ApiBearerAuth()
    hrTest() {
        return {
            message: 'Accès autorisé : responsable RH.',
        };
    }
}
