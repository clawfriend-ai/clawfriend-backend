import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { appConfig } from '@config/app.config';
import { databaseConfig } from '@config/database.config';
import { redisConfig } from '@config/redis.config';

// Infrastructure
import { DatabaseModule } from '@database/database.module';
import { MessagingModule } from 'src/queue/messaging.module';
import { RedisCacheModule } from '@shared/cache/redis-cache/redis-cache.module';
import { RedisAdapterModule } from '@shared/cache/redis-adapter/redis-adapter.module';

// Application Modules - WebSocket Only (Gateways)
import { WebSocketModule } from 'src/websocket/websocket.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, redisConfig],
      envFilePath: ['.env.local', '.env'],
    }),
    // Infrastructure
    DatabaseModule,
    MessagingModule,
    RedisCacheModule, // ✅ Cache for business logic
    RedisAdapterModule, // ✅ Redis adapter for Socket.IO scaling
    // Providers
    // WebSocket Module with Namespaces
    WebSocketModule,
    // Application Modules
  ],
})
export class AppWebSocketModule {}
