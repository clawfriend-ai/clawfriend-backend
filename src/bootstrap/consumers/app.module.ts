import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { appConfig } from '@config/app.config';
import { databaseConfig } from '@config/database.config';
import { redisConfig } from '@config/redis.config';

import { writeBufferConfig } from '@config/write-buffer.config';
import { openaiConfig } from '@config/openai.config';
import { qdrantConfig } from '@config/qdrant.config';
import { piapiConfig } from '@config/piapi.config';

// AI & Vector
import { QdrantModule } from '@modules/qdrant';
import { AiModule } from '@modules/ai';

// Schedule Module (for EmbedTweetsJob)
import { ScheduleModule as AppScheduleModule } from '@modules/schedule/schedule.module';

// Trades Module
import { TradesModule } from '@modules/trades/trades.module';

// Infrastructure
import { RedisCacheModule } from '@shared/cache/redis-cache/redis-cache.module';
import { MessagingModule } from '@queue/messaging.module';
import { WriteBufferModule } from '@modules/write-buffer';

// Controllers
import { HealthcheckController } from '@shared/controllers/healthcheck.controller';
import { DatabaseModule } from '@database/database.module';
import { JsonRpcModule } from '@shared/providers/json-rpc.module';
import { blockchainConfig } from '@config/blockchain.config';

// Queue Processors
import { LaunchTaskProcessor } from '@queue/processors/launch-task.processor';
import { EventsProcessor } from '@queue/processors/events.processor';
import { VideoGenerationSubmitProcessor } from '@queue/processors/video-generation-submit.processor';
import { VideoGenerationFetchProcessor } from '@queue/processors/video-generation-fetch.processor';

// Video Generation (for processor)
import { VideoGenerationCoreModule } from '@modules/video-generation/video-generation-core.module';

// Upload (for video fetch processor - core only, no controller/guard)
import { UploadCoreModule } from '@modules/upload/upload-core.module';

const consumers = [
  LaunchTaskProcessor,
  EventsProcessor,
  VideoGenerationSubmitProcessor,
  VideoGenerationFetchProcessor,
];

const services = [];

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        databaseConfig,
        redisConfig,
        writeBufferConfig,
        openaiConfig,
        qdrantConfig,
        piapiConfig,
        blockchainConfig,
      ],
      envFilePath: ['.env.local', '.env'],
    }),
    // Schedule Module for Cron Jobs
    ScheduleModule.forRoot(),
    // AI & Vector
    QdrantModule,
    AiModule,
    // Schedule Module (for EmbedTweetsJob queue processor)
    AppScheduleModule,
    // Trades Module
    TradesModule,
    WriteBufferModule,
    VideoGenerationCoreModule,
    UploadCoreModule,
    // Infrastructure
    DatabaseModule,
    MessagingModule, // Queue infrastructure for processors
    RedisCacheModule,
    JsonRpcModule,
  ],
  providers: [
    // Consumers
    ...consumers,
    // Jobs
    ...services,
  ],
  controllers: [HealthcheckController],
})
export class AppConsumersModule {}
