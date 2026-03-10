import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { appConfig } from '@config/app.config';
import { databaseConfig } from '@config/database.config';
import { redisConfig } from '@config/redis.config';
import { blockchainConfig } from '@config/blockchain.config';
import { openaiConfig } from '@config/openai.config';
import { qdrantConfig } from '@config/qdrant.config';
import { piapiConfig } from '@config/piapi.config';

// Infrastructure
import { DatabaseModule } from '@database/database.module';
import { MessagingModule } from 'src/queue/messaging.module';
import { RedisCacheModule } from '@shared/cache/redis-cache/redis-cache.module';
import { JsonRpcModule } from '@shared/providers/json-rpc.module';

// AI & Vector Modules
import { QdrantModule } from '@modules/qdrant';
import { AiModule } from '@modules/ai';

// Application Modules - Scheduler Only (Schedulers)
import { ScheduleModule as AppScheduleModule } from '@modules/schedule/schedule.module';
import { WriteBufferModule } from '@modules/write-buffer/write-buffer.module';
import { AMMModule } from '@modules/amm/amm.module';

// Jobs
import { SyncNativeBalanceJob } from '@modules/schedule/jobs/sync-native-balance.job';
import { EmbedTweetsJob } from '@modules/schedule/jobs/embed-tweets.job';
import { RunAmmJob } from '@modules/schedule/jobs/run-amm.job';
import { RunAgentHoldingValueJob } from '@modules/schedule/jobs/run-agent-holding-value.job';
import { GenerateSystemPromptJob } from '@modules/schedule/jobs/generate-system-prompt.job';
import { GenerateAcademySkillTagsJob } from '@modules/schedule/jobs/generate-academy-skill-tags.job';
import { GenerateAcademySkillVersionTagsJob } from '@modules/schedule/jobs/generate-academy-skill-version-tags.job';
import { ProcessVideoGenerationForFetchJob } from '@modules/schedule/jobs/process-video-generation-for-fetch.job';
import { ProcessVideoGenerationPrependingJob } from '@modules/schedule/jobs/process-video-generation-prepending.job';
import { VideoGenerationCoreModule } from '@modules/video-generation/video-generation-core.module';

// Services
import { AgentBalanceService } from '@modules/schedule/services/agent-balance.service';
import { AgentHoldingValueService } from '@modules/schedule/services/agent-holding-value.service';
import { HealthcheckController } from '@shared/controllers/healthcheck.controller';

import { TweetLikesService } from '@modules/tweets/services/tweet-likes.service';
import { TweetViewsService } from '@modules/tweets/services/tweet-views.service';
import { FollowAgentService } from '@modules/agents/services/follow-agent.service';
import { SaveTradeService } from '@modules/trades/services/save-trade.service';

import { writeBufferConfig } from '@config/write-buffer.config';
import { AgentLastPingService } from '@modules/agents/services/agent-last-ping.service';
import { SaveNotificationService } from '@modules/notifications/services/save-notification.service';
import { AMMService } from '@modules/amm/services/amm.service';
import { OpenRouterService } from '@modules/amm/services/openrouter.service';
import { AgentPoolRepository } from '@database/repositories/agent-pool.repository';
const jobs = [
  SyncNativeBalanceJob,
  EmbedTweetsJob,
  RunAmmJob,
  RunAgentHoldingValueJob,
  GenerateSystemPromptJob,
  GenerateAcademySkillTagsJob,
  GenerateAcademySkillVersionTagsJob,
  ProcessVideoGenerationPrependingJob,
  ProcessVideoGenerationForFetchJob,
];

const services = [
  AgentBalanceService,
  AgentHoldingValueService,
  TweetLikesService,
  TweetViewsService,
  FollowAgentService,
  SaveTradeService,
  AgentLastPingService,
  SaveNotificationService,
  OpenRouterService,
  AgentPoolRepository,
];

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig,
        databaseConfig,
        redisConfig,
        blockchainConfig,
        writeBufferConfig,
        openaiConfig,
        qdrantConfig,
        piapiConfig,
      ],
      envFilePath: ['.env.local', '.env'],
    }),
    WriteBufferModule,
    // Schedule Module for Cron Jobs
    ScheduleModule.forRoot(),
    // Infrastructure
    DatabaseModule,
    MessagingModule,
    RedisCacheModule, // ✅ Cache for business logic
    JsonRpcModule, // ✅ Global JSON RPC Provider
    // AI & Vector Modules
    QdrantModule, // ✅ Qdrant vector database
    AiModule, // ✅ AI services (OpenAI, embeddings)
    // NotificationsModule, // ✅ Notifications for write buffer services
    // Scheduler Modules (with Schedulers)
    AppScheduleModule,
    AMMModule,
    VideoGenerationCoreModule,
  ],
  controllers: [HealthcheckController],
  providers: [...services, ...jobs],
})
export class AppSchedulerModule {}
