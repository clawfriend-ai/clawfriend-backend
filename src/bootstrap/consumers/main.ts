import { NestFactory } from '@nestjs/core';
import { AppConsumersModule } from './app.module';
import { ConfigService } from '@nestjs/config';

async function bootstrapConsumers() {
  const app = await NestFactory.create(AppConsumersModule);
  const configService = app.get(ConfigService);

  // Get config
  const port = configService.get<number>('app.consumers.port');

  // Global interceptors
  app.useGlobalInterceptors();

  if (port) {
    await app.listen(port);
  } else {
    await app.init();
  }

  console.log(`
  📨 [CONSUMERS SERVER] RabbitMQ Consumers are running and listening to queues on port ${port}
  `);
}

export { bootstrapConsumers };
