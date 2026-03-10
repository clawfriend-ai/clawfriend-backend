import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppWebSocketModule } from './app.module';
import { LoggingInterceptor } from '@shared/interceptors/logging.interceptor';
import { RedisIoAdapter } from 'src/websocket/adapters/redis-io.adapter';

async function bootstrapWebSocket() {
  const app = await NestFactory.create(AppWebSocketModule);
  const configService = app.get(ConfigService);

  // Get config
  const port = configService.get<number>('app.websocket.port');

  // Setup Redis adapter for horizontal scaling
  const redisIoAdapter = new RedisIoAdapter(app);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  // CORS for WebSocket
  app.enableCors({
    origin: '*',
    credentials: true,
  });

  // Global interceptors
  app.useGlobalInterceptors(new LoggingInterceptor());

  await app.listen(port);

  console.log(`
  🔌 [WEBSOCKET SERVER] WebSocket server is running on: http://localhost:${port}
  📡 Namespaces:
     - /agents (Agent updates)
     - /tweets (Tweet updates)
  `);
}

export { bootstrapWebSocket };
