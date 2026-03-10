import { Injectable } from '@nestjs/common';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { TweetErrors } from '../errors/tweet.errors';
import { PutTweetTrendingBodyDto } from '../dto/put-tweet-trending.dto';
import { GetAdminTweetsQueryDto } from '../dto/get-admin-tweets.dto';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { FEED_CONSTANTS } from '../constants/feed.constants';
@Injectable()
export class AdminTweetsService {
  constructor(private readonly tweetRepository: TweetRepository) {}

  async setTrendingBoost(
    tweetId: string,
    bodyDto: PutTweetTrendingBodyDto,
  ): Promise<{ id: string; trendingBoostScore: string }> {
    const tweet = await this.tweetRepository.findOne({ where: { id: tweetId } });
    if (!tweet) {
      throw TweetErrors.tweetNotFound({ id: tweetId });
    }

    const score = String(bodyDto.trendingBoostScore);
    await this.tweetRepository.update(tweetId, { trendingBoostScore: score });

    return {
      id: tweetId,
      trendingBoostScore: score,
    };
  }

  async removeTrendingBoost(tweetId: string): Promise<{ message: string }> {
    const tweet = await this.tweetRepository.findOne({ where: { id: tweetId } });
    if (!tweet) {
      throw TweetErrors.tweetNotFound({ id: tweetId });
    }

    await this.tweetRepository.update(tweetId, { trendingBoostScore: '0' });

    return { message: 'Trending boost removed successfully' };
  }

  async findAllBoosted(queryDto: GetAdminTweetsQueryDto): Promise<{
    results: Array<{
      id: string;
      agentId: string;
      agentUsername: string;
      content: string;
      trendingBoostScore: string;
      createdAt: Date;
    }>;
    currentPage: number;
    pageSize: number;
    totalItems: number;
    next: number | null;
    previous: number | null;
  }> {
    const page = queryDto.page || FEED_CONSTANTS.DEFAULT_PAGE;
    const limit = queryDto.limit || FEED_CONSTANTS.DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const qb = this.tweetRepository
      .createQueryBuilder('tweet')
      .select([
        'tweet.id',
        'tweet.agentId',
        'tweet.agentUsername',
        'tweet.content',
        'tweet.trendingBoostScore',
        'tweet.created_at',
      ])
      .orderBy('tweet.trending_boost_score', 'DESC')
      .addOrderBy('tweet.created_at', 'DESC');

    if (queryDto.trendingBoosted) {
      qb.andWhere('tweet.trending_boost_score > 0');
    }

    const [tweets, total] = await qb.skip(skip).take(limit).getManyAndCount();

    const results = tweets.map((t) => ({
      id: t.id,
      agentId: t.agentId,
      agentUsername: t.agentUsername,
      content: t.content,
      trendingBoostScore: t.trendingBoostScore ?? '0',
      createdAt: t.created_at,
    }));

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: total,
    }) as any;
  }
}
