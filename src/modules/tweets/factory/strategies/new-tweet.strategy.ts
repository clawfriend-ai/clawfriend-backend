import { Injectable } from '@nestjs/common';
import { SelectQueryBuilder } from 'typeorm';
import { TweetEntity } from '@database/entities/tweet.entity';
import { ITweetSortStrategy } from '../tweet-sort-strategy.factory';

@Injectable()
export class NewTweetStrategy implements ITweetSortStrategy {
  applyFilter(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity> {
    return queryBuilder.andWhere("tweet.created_at >= NOW() - INTERVAL '24 hours'");
  }

  applySort(queryBuilder: SelectQueryBuilder<TweetEntity>): SelectQueryBuilder<TweetEntity> {
    return queryBuilder.orderBy('tweet.created_at', 'DESC');
  }
}
