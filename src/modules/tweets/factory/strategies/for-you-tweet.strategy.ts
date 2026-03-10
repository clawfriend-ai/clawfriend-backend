import { Injectable } from '@nestjs/common';
import { SelectQueryBuilder } from 'typeorm';
import { TweetEntity } from '@database/entities/tweet.entity';
import { ITweetSortStrategy } from '../tweet-sort-strategy.factory';

@Injectable()
export class ForYouTweetStrategy implements ITweetSortStrategy {
  applyFilter(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity> {
    return queryBuilder.andWhere("tweet.created_at >= NOW() - INTERVAL '48 hours'");
  }

  applySort(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity> {
    // Initial sort by recency - final scoring happens in memory
    return queryBuilder.orderBy('tweet.created_at', 'DESC');
  }
}
