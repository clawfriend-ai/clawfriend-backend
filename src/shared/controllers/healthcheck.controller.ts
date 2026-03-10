import {
  Controller,
  Get,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthcheckResponseDto } from '@shared/dtos/healthcheck.dto';

@ApiTags('Healthcheck')
@Controller('health')
export class HealthcheckController {
  @Get()
  @ApiOperation({ summary: 'Check the health of the application' })
  @ApiResponse({ status: 200, description: 'Healthcheck successful', type: HealthcheckResponseDto })
  async healthcheck(): Promise<HealthcheckResponseDto> {
    return {
      success: true,
      message: 'Healthcheck successful',
    };
  }

  // ========== TEST ENDPOINTS FOR 500 ERROR MONITORING ==========
  // These endpoints are for testing the InternalServerErrorMonitorFilter
  // They should be removed or protected in production

  @Get('test/error-500')
  @ApiOperation({ summary: '[TEST] Trigger a 500 Internal Server Error' })
  @ApiResponse({ status: 500, description: 'Internal Server Error' })
  async testError500(): Promise<never> {
    throw new InternalServerErrorException('This is a test 500 error for Telegram monitoring');
  }

  @Get('test/error-500-generic')
  @ApiOperation({ summary: '[TEST] Trigger a generic 500 error' })
  @ApiResponse({ status: 500, description: 'Internal Server Error' })
  async testError500Generic(): Promise<never> {
    // Simulate an unexpected error that results in 500
    throw new Error('Unexpected error - database connection failed');
  }

  @Get('test/error-404')
  @ApiOperation({ summary: '[TEST] Trigger a 404 Not Found Error (should NOT send Telegram)' })
  @ApiResponse({ status: 404, description: 'Not Found' })
  async testError404(): Promise<never> {
    throw new NotFoundException(
      'Resource not found - this should NOT trigger Telegram notification',
    );
  }

  @Get('test/error-400')
  @ApiOperation({ summary: '[TEST] Trigger a 400 Bad Request Error (should NOT send Telegram)' })
  @ApiResponse({ status: 400, description: 'Bad Request' })
  async testError400(): Promise<never> {
    throw new BadRequestException(
      'Invalid request - this should NOT trigger Telegram notification',
    );
  }

  @Get('test/success-200')
  @ApiOperation({ summary: '[TEST] Return successful 200 response (should NOT send Telegram)' })
  @ApiResponse({ status: 200, description: 'Success' })
  async testSuccess200(): Promise<{ success: boolean; message: string }> {
    return {
      success: true,
      message: 'This is a successful 200 response - should NOT trigger Telegram notification',
    };
  }
}
