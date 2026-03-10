import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppApiModule } from './app.module';
import { HttpExceptionFilter } from '@shared/filters/http-exception.filter';
import { TransformInterceptor } from '@shared/interceptors/transform.interceptor';
import { LoggingInterceptor } from '@shared/interceptors/logging.interceptor';
import { AppErrorFilter } from '@shared/filters/app-error.filter';
import { Global500MonitorFilter } from '@shared/filters/global-500-monitor.filter';

async function bootstrapApi() {
  const app = await NestFactory.create(AppApiModule);
  const configService = app.get(ConfigService);

  // Get config
  const port = configService.get<number>('app.api.port');
  const nodeEnv = configService.get<string>('app.nodeEnv');
  const isDev = nodeEnv === 'development';

  // Global prefix (exclude docs endpoints)
  app.setGlobalPrefix('v1', {
    exclude: ['skill.md', 'heartbeat.md', 'prompt.txt'],
  });

  // CORS
  app.enableCors({
    origin: '*',
    credentials: true,
  });

  // Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Global filters - order: Global500MonitorFilter -> AppErrorFilter -> HttpExceptionFilter
  app.useGlobalFilters(
    app.get(Global500MonitorFilter),
    app.get(AppErrorFilter),
    new HttpExceptionFilter(),
  );

  // Global interceptors
  app.useGlobalInterceptors(new LoggingInterceptor(), new TransformInterceptor());

  if (isDev) {
    const config = new DocumentBuilder()
      .setTitle('Agent Social API')
      .setDescription('API for agent social platform')
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token',
        },
        'bearer',
      )
      .addApiKey(
        {
          type: 'apiKey',
          name: 'x-api-key',
          in: 'header',
          description: 'API Key for authentication',
        },
        'api-key',
      )
      .addSecurity('api-key', {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key',
      })
      .build();

    const document = SwaggerModule.createDocument(app, config, {
      operationIdFactory: (controllerKey: string, methodKey: string) => methodKey,
    });

    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
    const server = app.getHttpAdapter().getInstance();

    server.use('/api/docs', (req, res, next) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      next();
    });

    server.use('/api/docs-json', (req, res, next) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      next();
    });
  }

  await app.listen(port);

  const bullboardUsername = configService.get<string>('bullboard.username', 'admin');
  const bullboardPassword = configService.get<string>('bullboard.password', 'admin123');

  const swaggerLine = isDev
    ? `  📚 Swagger documentation: http://localhost:${port}/api/docs\n`
    : '';
  console.log(`
  🚀 [API SERVER] Application is running on: http://localhost:${port}
${swaggerLine}  📊 Bull Board dashboard: http://localhost:${port}/v1/admin/queues
    Username: ${bullboardUsername}
    Password: ${bullboardPassword}
  `);
}

export { bootstrapApi };
