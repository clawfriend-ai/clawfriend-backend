import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Logger,
  Injectable,
} from '@nestjs/common';
import { AppError } from '../errors/app-errors';
import { Request, Response } from 'express';
import { TelegramMonitorService } from '@shared/telegram-monitor/telegram-monitor.service';

@Injectable()
@Catch(AppError)
export class AppErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(AppErrorFilter.name);

  constructor(private readonly telegramMonitor: TelegramMonitorService) {}

  catch(exception: AppError<any>, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    this.logger.debug(
      `[${exception.statusCode}] ${exception.errorCode} - ${exception.message} | ${request.method} ${request.url}`,
      exception.stack,
    );

    if (exception.statusCode === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.sendTelegramNotification(exception, request);
    }

    const errorResponse = {
      success: false,
      error: {
        code: exception.errorCode,
        message: exception.message,
        statusCode: exception.statusCode,
        path: request.url,
        timestamp: new Date().toISOString(),
      },
    };

    return response.status(exception.statusCode).json(errorResponse);
  }

  private sendTelegramNotification(exception: AppError<any>, request: Request): void {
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
        error: {
          message: exception.message,
          name: exception.name,
          type: exception.constructor?.name,
          statusCode: exception.statusCode,
          stack: exception.stack,
        },
        metadata: {
          timestamp: new Date().toISOString(),
          nodeEnv: process.env.NODE_ENV || 'unknown',
          layer: 'Service',
        },
      })
      .catch((error) => {
        this.logger.error('Failed to send Telegram notification:', error);
      });
  }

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
      if (sanitized[key]) sanitized[key] = '***REDACTED***';
      const lowerKey = key.toLowerCase();
      if (sanitized[lowerKey]) sanitized[lowerKey] = '***REDACTED***';
    });
    return sanitized;
  }
}

// Usage in main.ts:
// app.useGlobalFilters(new SimpleErrorFilter());
