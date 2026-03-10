import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import { TelegramMonitorService } from '@shared/telegram-monitor/telegram-monitor.service';
import { AppError } from '@shared/errors/app-errors';

/**
 * Global Exception Filter for monitoring 500 Internal Server Errors
 *
 * This filter catches ALL exceptions from ANY layer (Guards, Interceptors, Controllers, Services)
 * and automatically sends Telegram notifications for 500 errors.
 *
 * Key Features:
 * - Catches all exceptions with @Catch() decorator (no parameters)
 * - Monitors 500 Internal Server Errors only
 * - Sends non-blocking Telegram notifications
 * - Re-throws exception to let other filters handle the response
 * - Works with Guards (executes before interceptors in NestJS lifecycle)
 *
 * NestJS Filter Execution Order (LIFO - Last In First Out):
 * 1. Global500MonitorFilter (this one) - monitors and sends Telegram
 * 2. AppErrorFilter - formats AppError responses
 * 3. HttpExceptionFilter - formats HttpException responses
 */
@Injectable()
@Catch() // Catch ALL exceptions (no parameters = catch everything)
export class Global500MonitorFilter implements ExceptionFilter {
  private readonly logger = new Logger(Global500MonitorFilter.name);

  constructor(private readonly telegramMonitor: TelegramMonitorService) {}

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse();

    // Extract status code from exception
    const statusCode = this.getStatusCode(exception);

    // Send Telegram notification for 500 Internal Server Errors
    if (statusCode === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.sendTelegramNotification(exception, request);
    }

    // Check if this is an AppError (custom error)
    if (exception instanceof AppError) {
      // Let AppErrorFilter handle it
      throw exception;
    }

    // Check if this is an HttpException (NestJS built-in)
    if (exception instanceof HttpException) {
      // Format HttpException response as JSON
      const exceptionResponse = exception.getResponse();
      const message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : (exceptionResponse as any)?.message || exception.message;

      return response.status(statusCode).json({
        statusCode: statusCode,
        timestamp: new Date().toISOString(),
        path: request.url,
        message,
      });
    }

    // For all other exceptions (including errors from Guards), format as JSON
    // This prevents NestJS from returning HTML error page
    return response.status(statusCode).json({
      statusCode: statusCode,
      timestamp: new Date().toISOString(),
      path: request.url,
      message: exception?.message || 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? exception?.stack : undefined,
    });
  }

  /**
   * Extract status code from various exception types
   */
  private getStatusCode(exception: any): number {
    // Handle HttpException (includes NestJS built-in exceptions)
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    // Handle custom AppError
    if (exception instanceof AppError) {
      return exception.statusCode;
    }

    // Handle exceptions with status or statusCode property
    if (exception?.status) {
      return exception.status;
    }

    if (exception?.statusCode) {
      return exception.statusCode;
    }

    // Default to 500 for unknown errors
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  /**
   * Send Telegram notification for 500 error (non-blocking)
   */
  private sendTelegramNotification(exception: any, request: Request): void {
    // Send notification asynchronously, never block the request
    this.telegramMonitor
      .notify({
        title: `🚨 500 ERROR: ${request.method} ${request.url}`,
        request: {
          method: request.method,
          url: request.url,
          params: (request as any).params,
          query: request.query,
          body: request.body,
          headers: this.sanitizeHeaders(request.headers),
        },
        success: false,
        error: this.buildErrorDetails(exception),
        metadata: {
          timestamp: new Date().toISOString(),
          nodeEnv: process.env.NODE_ENV || 'unknown',
          layer: this.detectErrorLayer(exception),
        },
      })
      .catch((error) => {
        // Log error but never throw - monitoring should never break the app
        this.logger.error('Failed to send Telegram notification:', error);
      });
  }

  /**
   * Build detailed error information
   */
  private buildErrorDetails(error: any): any {
    const errorDetails: any = {
      message: error?.message || 'Unknown error',
      name: error?.name || '',
      type: error?.constructor?.name || '',
    };

    // Add stack trace (truncated for readability)
    if (error?.stack) {
      const stackLines = error.stack.split('\n').slice(0, 15);
      errorDetails.stack = stackLines.join('\n');
    }

    // Add query details for database errors
    if (error?.query) {
      errorDetails.query = error.query.substring(0, 500);
    }
    if (error?.parameters) {
      errorDetails.parameters = error.parameters;
    }

    // Add HTTP status if available
    if (error?.status || error?.statusCode) {
      errorDetails.statusCode = error.status || error.statusCode;
    }

    // Add validation errors if available
    if (error?.response?.message) {
      errorDetails.validationErrors = error.response.message;
    }

    return errorDetails;
  }

  /**
   * Detect which layer the error came from based on stack trace
   */
  private detectErrorLayer(error: any): string {
    const stack = error?.stack || '';

    if (stack.includes('Guard') || stack.includes('guard')) {
      return 'Guard';
    }
    if (stack.includes('Interceptor') || stack.includes('interceptor')) {
      return 'Interceptor';
    }
    if (stack.includes('Controller') || stack.includes('controller')) {
      return 'Controller';
    }
    if (stack.includes('Service') || stack.includes('service')) {
      return 'Service';
    }
    if (stack.includes('Repository') || stack.includes('repository')) {
      return 'Repository';
    }

    return 'Unknown';
  }

  /**
   * Sanitize sensitive headers
   */
  private sanitizeHeaders(headers: any): any {
    const sanitized = { ...headers };
    const sensitiveKeys = [
      'authorization',
      'cookie',
      'x-api-key',
      'api-key',
      'x-auth-token',
      'auth-token',
    ];

    sensitiveKeys.forEach((key) => {
      if (sanitized[key]) {
        sanitized[key] = '***REDACTED***';
      }
      // Also check lowercase variants
      const lowerKey = key.toLowerCase();
      if (sanitized[lowerKey]) {
        sanitized[lowerKey] = '***REDACTED***';
      }
    });

    return sanitized;
  }
}
