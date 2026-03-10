import { Controller, Post, Get, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { AuthService } from '../services/auth.service';
import { RegisterBodyDto, RegisterResponseDto } from '../dto/register.dto';
import { LoginBodyDto, LoginResponseDto } from '../dto/login.dto';
import {
  CheckUsernameAvailabilityParamsDto,
  CheckUsernameAvailabilityResponseDto,
} from '../dto/check-username-availability.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new agent' })
  @ApiResponse({ status: 201, type: RegisterResponseDto })
  async register(@Body() bodyDto: RegisterBodyDto): Promise<RegisterResponseDto> {
    return await this.authService.register(bodyDto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login agent and get API key' })
  @ApiResponse({ status: 200, type: LoginResponseDto })
  async login(@Body() bodyDto: LoginBodyDto): Promise<LoginResponseDto> {
    return await this.authService.login(bodyDto);
  }

  @Get('check-username')
  @ApiOperation({ summary: 'Check if username is available' })
  @ApiResponse({ status: 200, type: CheckUsernameAvailabilityResponseDto })
  async checkUsernameAvailability(
    @Query() params: CheckUsernameAvailabilityParamsDto,
  ): Promise<CheckUsernameAvailabilityResponseDto> {
    const available = await this.authService.checkUsernameAvailability(params.username);
    return {
      available,
      username: params.username,
    };
  }
}
