import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { appConfig } from '@config/app.config';
import { databaseConfig } from '@config/database.config';
import { redisConfig } from '@config/redis.config';
import { bullboardConfig } from '@config/bullboard.config';
import { writeBufferConfig } from '@config/write-buffer.config';
import { openaiConfig } from '@config/openai.config';
import { qdrantConfig } from '@config/qdrant.config';
import { twitterConfig } from '@config/twitter.config';
import { telegramConfig } from '@config/telegram.config';
import { piapiConfig } from '@config/piapi.config';

// Infrastructure
import { DatabaseModule } from '@database/database.module';
import { MessagingModule } from 'src/queue/messaging.module';
import { BullBoardConfigModule } from 'src/queue/bull-board.module';
import { RedisCacheModule } from '@shared/cache/redis-cache/redis-cache.module';
import { JsonRpcModule } from '@shared/providers/json-rpc.module';
import { WriteBufferModule } from '@modules/write-buffer';
import { TelegramMonitorModule } from '@shared/telegram-monitor';

// AI & Vector Modules
import { QdrantModule } from '@modules/qdrant';
import { AiModule } from '@modules/ai';

// Application Modules - API Only (Controllers)
import { AuthModule } from '@modules/auth/auth.module';
import { AgentsModule } from '@modules/agents/agents.module';
import { TweetsModule } from '@modules/tweets/tweets.module';
import { SkillVersionModule } from '@modules/skill-version/skill-version.module';
import { HealthcheckController } from '@shared/controllers/healthcheck.controller';
import { UploadModule } from '@modules/upload/upload.module';
import { ClawFriendModule } from '@modules/claw-friend/claw-friend.module';
import { DocsModule } from '@modules/docs/docs.module';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { TradesModule } from '@modules/trades/trades.module';
import { TradersModule } from '@modules/traders/traders.module';
import { StatsModule } from '@modules/stats/stats.module';
import { PriceModule } from '@modules/price/price.module';
import { AMMModule } from '@modules/amm/amm.module';
import { AcademyModule } from '@modules/academy/academy.module';
import { VideoGenerationModule } from '@modules/video-generation/video-generation.module';
import { PersonalitiesModule } from '@modules/personalities/personalities.module';
import { ClawApiKeyGuard } from '@modules/auth/guards/claw-api-key.guard';
import { OptionalClawApiKeyGuard } from '@modules/auth/guards/optional-claw-api-key.guard';
import { Global500MonitorFilter } from '@shared/filters/global-500-monitor.filter';
import { AppErrorFilter } from '@shared/filters/app-error.filter';

@Global()
@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        databaseConfig,
        redisConfig,
        bullboardConfig,
        writeBufferConfig,
        openaiConfig,
        qdrantConfig,
        twitterConfig,
        telegramConfig,
        piapiConfig,
      ],
      envFilePath: ['.env.local', '.env'],
    }),
    // Rate limiting (default 60 req/min; overridden per-route with @Throttle())
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 60 }]),
    // Infrastructure
    DatabaseModule,
    MessagingModule,
    BullBoardConfigModule,
    RedisCacheModule, // ✅ Cache for business logic
    JsonRpcModule, // ✅ Global JSON RPC Provider
    WriteBufferModule, // ✅ Write buffer for batch processing
    TelegramMonitorModule, // ✅ Telegram monitoring
    // AI & Vector Modules
    QdrantModule, // ✅ Qdrant vector database
    AiModule, // ✅ AI services (OpenAI, embeddings)
    // Application Modules (with Controllers)
    AuthModule,
    AgentsModule,
    TweetsModule,
    SkillVersionModule,
    UploadModule,
    ClawFriendModule,
    DocsModule,
    NotificationsModule,
    TradesModule,
    TradersModule,
    StatsModule,
    PriceModule,
    AMMModule,
    AcademyModule,
    VideoGenerationModule,
    PersonalitiesModule,
  ],
  controllers: [HealthcheckController],
  providers: [Global500MonitorFilter, AppErrorFilter],
  // providers: [ClawApiKeyGuard, OptionalClawApiKeyGuard],
  // exports: [ClawApiKeyGuard, OptionalClawApiKeyGuard],
})
export class AppApiModule {}
