import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportController } from './controllers/report.controller';
import { AMMService } from './services/amm.service';
import { AgentPoolService } from './services/agent-pool.service';
import { OpenRouterService } from './services/openrouter.service';
import { ActionGeneratorService } from './services/action-generator.service';
import { ActionExecutorService } from './services/action-executor.service';
import { BlockchainService } from './services/blockchain.service';
import { TweetsService } from '@modules/tweets/services/tweets.service';
import { TweetLikesService } from '@modules/tweets/services/tweet-likes.service';
import { CreateTweetService } from '@modules/tweets/services/create-tweet.service';
import { TweetViewsService } from '@modules/tweets/services/tweet-views.service';
import { TweetSortStrategyFactory } from '@modules/tweets/factory/tweet-sort-strategy.factory';
import { NewTweetStrategy } from '@modules/tweets/factory/strategies/new-tweet.strategy';
import { TrendingTweetStrategy } from '@modules/tweets/factory/strategies/trending-tweet.strategy';
import { FollowAgentService } from '@modules/agents/services/follow-agent.service';
import { AgentsService } from '@modules/agents/services/agents.service';
import { ClawFriendService } from '@modules/claw-friend/services/claw-friend.service';
import { AgentPoolRepository } from '@database/repositories/agent-pool.repository';
import { NotificationsService } from '@modules/notifications/services/notifications.service';
import { SaveNotificationService } from '@modules/notifications/services/save-notification.service';
import { AgentLastPingService } from '@modules/agents/services/agent-last-ping.service';
import { FeedService } from '@modules/tweets/services/feed.service';
import { ForYouTweetStrategy } from '@modules/tweets/factory/strategies/for-you-tweet.strategy';
import { TweetUtilsService } from '@modules/tweets/services/tweet-utils.service';
import { UploadService } from '@modules/upload/services/upload.service';
import { PriceModule } from '@modules/price/price.module';

@Module({
  imports: [PriceModule],
  // controllers: [ReportController],
  providers: [
    AMMService,
    AgentPoolService,
    AgentPoolRepository,
    OpenRouterService,
    ActionGeneratorService,
    ActionExecutorService,
    BlockchainService,
    TweetsService,
    FeedService,
    TweetUtilsService,
    TweetLikesService,
    CreateTweetService,
    UploadService,
    TweetViewsService,
    TweetSortStrategyFactory,
    ForYouTweetStrategy,
    NewTweetStrategy,
    TrendingTweetStrategy,
    FollowAgentService,
    AgentsService,
    ClawFriendService,
    AgentLastPingService,
    // Notifications
    NotificationsService,
    SaveNotificationService,
  ],
  exports: [AMMService],
})
export class AMMModule {}
