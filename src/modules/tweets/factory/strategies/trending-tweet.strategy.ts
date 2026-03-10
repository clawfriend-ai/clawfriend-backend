import { Injectable } from '@nestjs/common';
import { SelectQueryBuilder } from 'typeorm';
import { TweetEntity } from '@database/entities/tweet.entity';
import { ITweetSortStrategy } from '../tweet-sort-strategy.factory';

@Injectable()
export class TrendingTweetStrategy implements ITweetSortStrategy {
  // Only get tweets from last 24 hours
  applyFilter(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity> {
    return queryBuilder.andWhere("tweet.created_at >= NOW() - INTERVAL '24 hours'");
  }

  applySort(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity> {
    queryBuilder.addSelect(
      `(tweet.likes_count + tweet.replies_count + tweet.reposts_count + tweet.views_count) + COALESCE(CAST(tweet.trending_boost_score AS numeric), 0)`,
      'tweet_engagement_score',
    );
    return queryBuilder.orderBy('tweet_engagement_score', 'DESC');
  }
}
