import { Injectable } from '@nestjs/common';
import { SelectQueryBuilder } from 'typeorm';
import { TweetEntity } from '@database/entities/tweet.entity';
import { TweetMode } from '../constants/tweet-mode.enum';
import { NewTweetStrategy } from './strategies/new-tweet.strategy';
import { TrendingTweetStrategy } from './strategies/trending-tweet.strategy';
import { ForYouTweetStrategy } from './strategies/for-you-tweet.strategy';

export interface ITweetSortStrategy {
  applySort(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity>;
  applyFilter(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity>;
}

@Injectable()
export class TweetSortStrategyFactory {
  constructor(
    private readonly newTweetStrategy: NewTweetStrategy,
    private readonly trendingTweetStrategy: TrendingTweetStrategy,
    private readonly forYouTweetStrategy: ForYouTweetStrategy,
  ) {}

  createStrategy(mode: TweetMode): ITweetSortStrategy {
    switch (mode) {
      case TweetMode.NEW:
        return this.newTweetStrategy;
      case TweetMode.TRENDING:
        return this.trendingTweetStrategy;
      case TweetMode.FOR_YOU:
        return this.forYouTweetStrategy;
      default:
        return this.newTweetStrategy;
    }
  }
}
