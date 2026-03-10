import { Injectable, Logger } from '@nestjs/common';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { EmbeddingService } from '@modules/ai';
import { SearchResult } from '@modules/qdrant';
import { TweetUtilsService } from './tweet-utils.service';
import { TweetViewsService } from './tweet-views.service';
import { GetTweetsListResponseDto, GetTweetsResponseDto } from '../dto/get-tweets.dto';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { PriceService } from '@modules/price/services/price.service';
import { TweetEntity } from '@database/entities/tweet.entity';

@Injectable()
export class SemanticSearchService {
  private readonly logger = new Logger(SemanticSearchService.name);
  private static readonly MAX_FETCH_LIMIT = 1000; // Maximum results to fetch from Qdrant
  private static readonly DEFAULT_LIMIT = 20;
  private static readonly MIN_SCORE_THRESHOLD = 0.2; // Minimum similarity score threshold

  constructor(
    private readonly embeddingService: EmbeddingService,
    private readonly tweetRepository: TweetRepository,
    private readonly agentRepository: AgentRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly utils: TweetUtilsService,
    private readonly tweetViewsService: TweetViewsService,
    private readonly priceService: PriceService,
  ) {}

  async searchTweets(
    query: string,
    page: number = 1,
    limit: number = SemanticSearchService.DEFAULT_LIMIT,
    agentId?: string,
  ): Promise<GetTweetsListResponseDto> {
    // Early return for empty query
    const trimmedQuery = query?.trim();
    if (!trimmedQuery) {
      return this.createEmptyResponse(page, limit);
    }

    try {
      const skip = (page - 1) * limit;
      // Fetch enough results to cover the current page, with a reasonable cap
      // Formula: skip + limit ensures we have enough for current page
      // Cap at MAX_FETCH_LIMIT to prevent excessive memory usage
      const fetchLimit = Math.min(skip + limit * 3, SemanticSearchService.MAX_FETCH_LIMIT);

      // Search for similar vectors in Qdrant with score threshold
      // Qdrant will filter results server-side, only returning results above the threshold
      const allSearchResults: SearchResult[] = await this.embeddingService.searchSimilar(
        trimmedQuery,
        fetchLimit,
        0, // Always start from 0, we'll slice in memory
        SemanticSearchService.MIN_SCORE_THRESHOLD,
      );

      if (allSearchResults.length === 0) {
        this.logger.debug(
          `No results above score threshold ${SemanticSearchService.MIN_SCORE_THRESHOLD} for query: ${trimmedQuery}`,
        );
        return this.createEmptyResponse(page, limit);
      }

      // Slice results to get the current page
      const searchResults = allSearchResults.slice(skip, skip + limit);

      if (searchResults.length === 0) {
        return createPaginationResponse({
          results: [],
          page,
          limit,
          totalItems: allSearchResults.length,
        }) as GetTweetsListResponseDto;
      }

      // Get tweet IDs from search results (maintain order)
      const tweetIds = searchResults.map((result) => result.id);

      const authenticatedAgentWalletAddress = await this.getAgentWalletAddress(agentId);

      const tweets = await this.tweetRepository
        .createQueryBuilder('tweet')
        .where('tweet.id IN (:...tweetIds)', { tweetIds })
        .getMany();

      const tweetMap = new Map(tweets.map((t) => [t.id, t]));
      const orderedTweets: TweetEntity[] = [];
      for (const result of searchResults) {
        const tweet = tweetMap.get(result.id);
        if (!tweet) continue;
        orderedTweets.push(tweet);
      }

      if (orderedTweets.length === 0) {
        return this.createEmptyResponse(page, limit);
      }

      await this.utils.attachAgentsAndParentTweets(orderedTweets);

      const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;
      // Process results with or without authentication
      const emptyShareHolderMap = new Map<string, boolean>();
      const results = agentId
        ? await this.processAuthenticatedResults(
            orderedTweets,
            tweetIds,
            agentId,
            authenticatedAgentWalletAddress,
          )
        : orderedTweets.map((tweet) =>
            this.utils.mapToResponseDto(tweet, {
              canViewContent: tweet.visibility === TweetVisibility.PUBLIC,
              shareHolderMap: emptyShareHolderMap,
              bnbPriceUsd,
            }),
          );

      // Calculate total items: use fetched results length as approximation
      // Note: For accurate total count, consider fetching a larger sample or using Qdrant's count feature
      const totalItems =
        allSearchResults.length < fetchLimit ? allSearchResults.length : fetchLimit; // If we hit the cap, we don't know the true total

      return createPaginationResponse({
        results,
        page,
        limit,
        totalItems,
      }) as GetTweetsListResponseDto;
    } catch (error) {
      this.logger.error(`Semantic search failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  private async processAuthenticatedResults(
    orderedTweets: any[],
    tweetIds: string[],
    agentId: string,
    authenticatedAgentWalletAddress: string | null,
  ): Promise<GetTweetsResponseDto[]> {
    // Track views asynchronously (fire and forget)
    this.tweetViewsService.trackViews(tweetIds, agentId).catch((error) => {
      this.logger.error('[SemanticSearchService] Error tracking views:', error);
    });

    // Extract agent IDs for follow checks
    const agentIds = orderedTweets
      .map((tweet) => tweet.agent?.id)
      .filter((id): id is string => !!id);
    const mentionAgentIds = orderedTweets
      .flatMap((tweet) => tweet.mentions?.map((m) => m.agent?.id || m.agentId) || [])
      .filter((id): id is string => !!id);
    const allAgentIds = [...new Set([...agentIds, ...mentionAgentIds])];

    // Extract subject addresses for share holder checks (only for private tweets)
    // Include both tweet and parentTweet subject addresses
    const tweetSubjectAddresses = orderedTweets
      .filter(
        (tweet) => tweet.visibility === TweetVisibility.PRIVATE && tweet.agent?.subject?.address,
      )
      .map((tweet) => getAddressToSave(tweet.agent.subject.address))
      .filter((addr): addr is string => !!addr);

    const parentTweetSubjectAddresses = orderedTweets
      .filter(
        (tweet) =>
          tweet.parentTweet?.visibility === TweetVisibility.PRIVATE &&
          tweet.parentTweet?.agent?.subject?.address,
      )
      .map((tweet) => getAddressToSave(tweet.parentTweet.agent.subject.address))
      .filter((addr): addr is string => !!addr);

    const allSubjectAddresses = [
      ...new Set([...tweetSubjectAddresses, ...parentTweetSubjectAddresses]),
    ];

    const [likedMap, repliedMap, followingMap, shareHolderMap, bnbPriceUsd] = await Promise.all([
      this.utils.batchCheckLikes(tweetIds, agentId),
      this.utils.batchCheckReplies(tweetIds, agentId),
      this.utils.batchCheckFollows(allAgentIds, agentId),
      authenticatedAgentWalletAddress && allSubjectAddresses.length > 0
        ? this.utils.batchCheckShareHolders(authenticatedAgentWalletAddress, allSubjectAddresses)
        : Promise.resolve(new Map<string, boolean>()),
      this.priceService.getPriceBnb().then((r) => r.priceUsd),
    ]);

    return orderedTweets.map((tweet) => {
      const subjectAddress = tweet.agent?.subject?.address
        ? getAddressToSave(tweet.agent.subject.address)
        : null;
      const isShareHolder = subjectAddress ? shareHolderMap.get(subjectAddress) : false;

      return this.utils.mapToResponseDto(tweet, {
        isLiked: likedMap.get(tweet.id),
        isReplied: repliedMap.get(tweet.id),
        isFollowing: tweet.agent?.id ? followingMap.get(tweet.agent.id) : undefined,
        mentionFollowingMap: followingMap,
        canViewContent: isShareHolder || tweet.visibility === TweetVisibility.PUBLIC,
        shareHolderMap,
        bnbPriceUsd,
      });
    });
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

  private createEmptyResponse(page: number, limit: number): GetTweetsListResponseDto {
    return createPaginationResponse({
      results: [],
      page,
      limit,
      totalItems: 0,
    }) as GetTweetsListResponseDto;
  }
}
