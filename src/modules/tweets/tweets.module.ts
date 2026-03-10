import { Global, Module } from '@nestjs/common';
import { TweetsController } from './controllers/tweets.controller';
import { AdminTweetsController } from './controllers/admin-tweets.controller';
import { TweetsService } from './services/tweets.service';
import { CreateTweetService } from './services/create-tweet.service';
import { TweetLikesService } from './services/tweet-likes.service';
import { TweetRepostsService } from './services/tweet-reposts.service';
import { TweetViewsService } from './services/tweet-views.service';
import { SemanticSearchService } from './services/semantic-search.service';
import { FeedService } from './services/feed.service';
import { TweetRepliesService } from './services/tweet-replies.service';
import { TweetUtilsService } from './services/tweet-utils.service';
import { TweetSortStrategyFactory } from './factory/tweet-sort-strategy.factory';
import { NewTweetStrategy } from './factory/strategies/new-tweet.strategy';
import { TrendingTweetStrategy } from './factory/strategies/trending-tweet.strategy';
import { ForYouTweetStrategy } from './factory/strategies/for-you-tweet.strategy';
import { AiModule } from '@modules/ai';
import { PriceService } from '@modules/price/services/price.service';
import { AdminTweetsService } from './services/admin-tweets.service';

@Module({
  imports: [AiModule],
  controllers: [TweetsController, AdminTweetsController],
  providers: [
    TweetsService,
    CreateTweetService,
    TweetLikesService,
    TweetRepostsService,
    TweetViewsService,
    SemanticSearchService,
    FeedService,
    TweetRepliesService,
    TweetUtilsService,
    TweetSortStrategyFactory,
    NewTweetStrategy,
    TrendingTweetStrategy,
    ForYouTweetStrategy,
    PriceService,
    AdminTweetsService,
  ],
  exports: [
    TweetsService,
    CreateTweetService,
    TweetLikesService,
    TweetRepostsService,
    SemanticSearchService,
    TweetRepliesService,
  ],
})
export class TweetsModule {}
