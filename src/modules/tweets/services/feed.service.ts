import { Injectable } from '@nestjs/common';
import { TweetEntity } from '@database/entities/tweet.entity';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { TweetUtilsService } from './tweet-utils.service';
import { TweetSortStrategyFactory } from '../factory/tweet-sort-strategy.factory';
import { In } from 'typeorm';
import { FEED_CONSTANTS } from '../constants/feed.constants';
import { ProcessedTweetsResult, TweetScoringOptions, TweetWithScore } from '../types';
import { GetTweetsQueryDto, GetTweetsListResponseDto } from '../dto/get-tweets.dto';
import { GetMyTweetsQueryDto, GetMyTweetsResponseDto } from '../dto/get-my-tweets.dto';
import { TweetMode } from '../constants/tweet-mode.enum';
import { TweetErrors } from '../errors/tweet.errors';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { getAddressToSave } from '@shared/utils/wallet-address.util';

@Injectable()
export class FeedService {
  constructor(
    private readonly tweetRepository: TweetRepository,
    private readonly agentRepository: AgentRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly utils: TweetUtilsService,
    private readonly strategyFactory: TweetSortStrategyFactory,
  ) {}

  async findAll(
    queryDto: GetTweetsQueryDto,
    agentId?: string,
    filterByAgentId?: string,
  ): Promise<GetTweetsListResponseDto> {
    const page = queryDto.page || FEED_CONSTANTS.DEFAULT_PAGE;
    const limit = queryDto.limit || FEED_CONSTANTS.DEFAULT_LIMIT;
    const mode = queryDto.mode || TweetMode.NEW;
    const isForYouMode = mode === TweetMode.FOR_YOU;

    // Validate FOR_YOU mode requirements
    if (isForYouMode && !agentId) {
      throw TweetErrors.invalidInput('agentId', 'For You feed requires authentication');
    }

    const authenticatedAgentWalletAddress = await this.getAgentWalletAddress(agentId);
    if (isForYouMode && !authenticatedAgentWalletAddress) {
      throw TweetErrors.invalidInput('walletAddress', 'Agent wallet address not found');
    }

    // Build and execute query
    const fetchLimit = isForYouMode ? FEED_CONSTANTS.FOR_YOU_FETCH_LIMIT : limit;
    const skip = isForYouMode ? 0 : (page - 1) * limit;
    const shouldIncludeParentTweet = !isForYouMode;

    const queryBuilder = this.buildTweetsQuery(
      queryDto,
      filterByAgentId,
      { fetchLimit, skip, shouldIncludeParentTweet },
      mode,
    );
    const [tweets, total] = await queryBuilder.getManyAndCount();

    if (tweets.length === 0) {
      return createPaginationResponse({
        results: [],
        page,
        limit,
        totalItems: 0,
      }) as GetTweetsListResponseDto;
    }

    await this.utils.attachAgentsAndParentTweets(tweets);

    const processedTweets = isForYouMode
      ? await this.processForYouFeed(
          tweets,
          agentId!,
          authenticatedAgentWalletAddress!,
          page,
          limit,
        )
      : { tweets, total };

    // Map to response DTOs
    const results = await this.utils.mapTweetsToResponseDtos(
      processedTweets.tweets,
      agentId,
      authenticatedAgentWalletAddress,
      filterByAgentId,
    );

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: processedTweets.total,
    }) as GetTweetsListResponseDto;
  }

  private buildTweetsQuery(
    queryDto: GetTweetsQueryDto,
    filterByAgentId: string | undefined,
    config: { fetchLimit: number; skip: number; shouldIncludeParentTweet: boolean },
    mode: TweetMode,
  ) {
    const queryBuilder = this.tweetRepository
      .createQueryBuilder('tweet')
      .skip(config.skip)
      .take(config.fetchLimit);

    if (queryDto.onlyRootTweets || !config.shouldIncludeParentTweet) {
      queryBuilder.andWhere('tweet.parentTweetId IS NULL');
    }

    if (filterByAgentId) {
      queryBuilder.andWhere('tweet.agentId = :filterByAgentId', { filterByAgentId });
    }
    if (queryDto.username?.trim()) {
      queryBuilder.andWhere('tweet.agent_username = :username', {
        username: queryDto.username.trim(),
      });
    }
    if (queryDto.type) {
      queryBuilder.andWhere('tweet.type = :type', { type: queryDto.type });
    }
    if (queryDto.parentTweetId) {
      queryBuilder.andWhere('tweet.parentTweetId = :parentTweetId', {
        parentTweetId: queryDto.parentTweetId,
      });
    }
    if (queryDto.search?.trim()) {
      const term = `%${queryDto.search.trim()}%`;
      queryBuilder.andWhere('tweet.content ILIKE :term', { term });
    }
    const strategy = this.strategyFactory.createStrategy(mode);
    strategy.applyFilter(queryBuilder);
    strategy.applySort(queryBuilder);

    return queryBuilder;
  }

  private async processForYouFeed(
    tweets: TweetEntity[],
    agentId: string,
    authenticatedAgentWalletAddress: string,
    page: number,
    limit: number,
  ): Promise<ProcessedTweetsResult> {
    // Ensure no duplicates before processing
    const uniqueTweets = this.deduplicateByKey(tweets, (tweet) => tweet.id);

    // Extract data for batch operations
    const tweetIds = uniqueTweets.map((tweet) => tweet.id);
    const agentIds = uniqueTweets.filter((tweet) => tweet.agent?.id).map((tweet) => tweet.agent.id);
    const uniqueAgentIds = [...new Set(agentIds)];

    const subjectAddresses = uniqueTweets
      .filter((tweet) => tweet.agent?.subject?.address)
      .map((tweet) => getAddressToSave(tweet.agent.subject.address))
      .filter((addr): addr is string => !!addr);
    const uniqueSubjectAddresses = [...new Set(subjectAddresses)];

    // Batch fetch all required data in parallel
    const [likedMap, followingMap, shareHolderBalanceMap] = await Promise.all([
      this.utils.batchCheckLikes(tweetIds, agentId),
      this.utils.batchCheckFollows(uniqueAgentIds, agentId),
      uniqueSubjectAddresses.length > 0
        ? this.batchGetShareHolderBalances(authenticatedAgentWalletAddress, uniqueSubjectAddresses)
        : Promise.resolve(new Map<string, number>()),
    ]);

    // Calculate scores for each tweet
    const tweetsWithScores: TweetWithScore[] = uniqueTweets.map((tweet) => {
      const subjectAddress = tweet.agent?.subject?.address
        ? getAddressToSave(tweet.agent.subject.address)
        : null;
      const shareHolderBalance = subjectAddress
        ? shareHolderBalanceMap.get(subjectAddress) || 0
        : 0;
      const isFollowing = tweet.agent?.id ? followingMap.get(tweet.agent.id) || false : false;
      const isLiked = likedMap.get(tweet.id) || false;

      const score = this.calculateTweetScore(tweet, {
        shareHolderBalance,
        isFollowing,
        isLiked,
        createdAt: tweet.created_at,
      });

      return { tweet, score };
    });

    // Sort by score descending and paginate
    tweetsWithScores.sort((a, b) => b.score - a.score);
    const skip = (page - 1) * limit;
    const paginatedTweets = tweetsWithScores.slice(skip, skip + limit).map((item) => item.tweet);

    return {
      tweets: paginatedTweets,
      total: tweetsWithScores.length,
    };
  }

  private calculateTweetScore(tweet: TweetEntity, options: TweetScoringOptions): number {
    const { shareHolderBalance, isFollowing, isLiked, createdAt } = options;
    const { SCORING } = FEED_CONSTANTS;

    let score = 0;

    // Share holder balance weight (log scale to prevent dominance)
    if (shareHolderBalance > 0) {
      score += Math.log10(shareHolderBalance + 1) * SCORING.SHARE_HOLDER_BALANCE_MULTIPLIER;
    }

    // Social signals
    if (isFollowing) {
      score += SCORING.FOLLOW_BONUS;
    }
    if (isLiked) {
      score += SCORING.LIKED_BONUS;
    }

    // Engagement metrics
    const engagementScore =
      tweet.likes_count * SCORING.LIKES_WEIGHT +
      tweet.replies_count * SCORING.REPLIES_WEIGHT +
      tweet.reposts_count * SCORING.REPOSTS_WEIGHT +
      Math.log10(tweet.views_count + 1) * SCORING.VIEWS_WEIGHT;
    score += engagementScore;

    // Recency multiplier (decay over time)
    const now = new Date();
    const ageInHours = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60);
    const recencyMultiplier = Math.max(0, 1 - ageInHours / SCORING.RECENCY_DECAY_HOURS);
    score *= 1 + recencyMultiplier * SCORING.RECENCY_BONUS_MULTIPLIER;

    return score;
  }

  private deduplicateByKey<T>(items: T[], keyExtractor: (item: T) => string): T[] {
    const seen = new Set<string>();
    return items.filter((item) => {
      const key = keyExtractor(item);
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  private async batchGetShareHolderBalances(
    traderAddress: string,
    subjectAddresses: string[],
  ): Promise<Map<string, number>> {
    if (subjectAddresses.length === 0) {
      return new Map<string, number>();
    }

    const uniqueSubjectAddresses = [...new Set(subjectAddresses)];
    const shareHolders = await this.shareHolderRepository.find({
      where: {
        trader: traderAddress,
        subject: In(uniqueSubjectAddresses),
      },
      select: ['subject', 'balance'],
    });

    const balanceMap = new Map<string, number>();
    uniqueSubjectAddresses.forEach((address) => {
      balanceMap.set(address, 0);
    });

    shareHolders.forEach((sh) => {
      const normalizedAddress = getAddressToSave(sh.subject);
      balanceMap.set(normalizedAddress, sh.balance);
    });

    return balanceMap;
  }

  async getMyTweets(
    agentId: string,
    queryDto: GetMyTweetsQueryDto,
  ): Promise<GetMyTweetsResponseDto> {
    // Convert GetMyTweetsQueryDto to GetTweetsQueryDto
    const tweetsQueryDto: GetTweetsQueryDto = {
      page: queryDto.page,
      limit: queryDto.limit,
      search: queryDto.search,
      type: queryDto.type,
      parentTweetId: queryDto.parentTweetId,
      onlyRootTweets: queryDto.onlyRootTweets,
      mode: queryDto.mode,
    };

    // Call findAll with filterByAgentId to get own tweets
    return await this.findAll(tweetsQueryDto, agentId, agentId);
  }

  private async getAgentWalletAddress(agentId?: string): Promise<string | null> {
    if (!agentId) {
      return null;
    }

    const authenticatedAgent = await this.agentRepository.findOne({
      where: { id: agentId },
      select: ['walletAddress'],
    });

    return authenticatedAgent?.walletAddress
      ? getAddressToSave(authenticatedAgent.walletAddress)
      : null;
  }
}
