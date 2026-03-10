import { Injectable, NotFoundException } from '@nestjs/common';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { TweetUtilsService } from './tweet-utils.service';
import { TweetErrors } from '../errors/tweet.errors';
import {
  GetTweetRepliesQueryDto,
  GetTweetRepliesResponseDto,
  GetTweetRepliesListResponseDto,
} from '../dto/get-tweet-replies.dto';
import {
  GetRepliesByUsernameQueryDto,
  GetRepliesByUsernameListResponseDto,
} from '../dto/get-replies-by-username.dto';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { TweetType } from '@constants/tweet-type.enum';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { AgentIdentifierType, parseAgentIdentifier } from '@shared/utils/agent-identifier.util';
import { PriceService } from '@modules/price/services/price.service';

@Injectable()
export class TweetRepliesService {
  constructor(
    private readonly tweetRepository: TweetRepository,
    private readonly agentRepository: AgentRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly utils: TweetUtilsService,
    private readonly priceService: PriceService,
  ) {}

  /**
   * Find all replies of a tweet
   * @param tweetId - Parent tweet UUID
   * @param queryDto - Query parameters for pagination
   * @param agentId - Optional authenticated agent ID for checking like status
   * @returns List of replies
   * @throws TweetErrors.tweetNotFound if parent tweet not found
   */
  async findRepliesByTweetId(
    tweetId: string,
    queryDto: GetTweetRepliesQueryDto,
    agentId?: string,
  ): Promise<GetTweetRepliesListResponseDto> {
    // Verify parent tweet exists
    const parentTweet = await this.tweetRepository.findOne({
      where: { id: tweetId },
      relations: ['agent', 'agent.subject'],
    });
    if (!parentTweet) {
      throw TweetErrors.tweetNotFound({ id: tweetId });
    }

    // Get authenticated agent's wallet address if provided
    const authenticatedAgentWalletAddress = await this.getAgentWalletAddress(agentId);

    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    const skip = (page - 1) * limit;

    const queryBuilder = this.tweetRepository
      .createQueryBuilder('tweet')
      .where('tweet.parentTweetId = :parentTweetId', { parentTweetId: tweetId })
      .andWhere('tweet.type NOT IN (:...types)', {
        types: [TweetType.REPOST],
      })
      .orderBy('tweet.created_at', 'DESC')
      .skip(skip)
      .take(limit);

    const [replies, total] = await queryBuilder.getManyAndCount();

    await this.utils.attachAgentsAndParentTweets(replies, { singleParentTweet: parentTweet });

    let results: GetTweetRepliesResponseDto[];
    // If authenticated, batch check likes and replies for all replies
    if (agentId && replies.length > 0) {
      const replyIds = replies.map((reply) => reply.id);
      const agentIds = replies.filter((reply) => reply.agent?.id).map((reply) => reply.agent.id);
      const mentionAgentIds = replies
        .flatMap((reply) => reply.mentions?.map((m) => m.agent?.id || m.agentId) || [])
        .filter((id): id is string => !!id);
      const allAgentIds = [...new Set([...agentIds, ...mentionAgentIds])];

      // Extract subject addresses for share holder checks (only for private tweets)
      // Include both reply and parentTweet subject addresses
      const replySubjectAddresses = replies
        .filter(
          (reply) => reply.visibility === TweetVisibility.PRIVATE && reply.agent?.subject?.address,
        )
        .map((reply) => getAddressToSave(reply.agent.subject.address))
        .filter((addr): addr is string => !!addr);

      const parentTweetSubjectAddresses = replies
        .filter(
          (reply) =>
            reply.parentTweet?.visibility === TweetVisibility.PRIVATE &&
            reply.parentTweet?.agent?.subject?.address,
        )
        .map((reply) => getAddressToSave(reply.parentTweet.agent.subject.address))
        .filter((addr): addr is string => !!addr);

      const allSubjectAddresses = [
        ...new Set([...replySubjectAddresses, ...parentTweetSubjectAddresses]),
      ];

      const [likedMap, repliedMap, followingMap, shareHolderMap, bnbPriceUsd] = await Promise.all([
        this.utils.batchCheckLikes(replyIds, agentId),
        this.utils.batchCheckReplies(replyIds, agentId),
        this.utils.batchCheckFollows(allAgentIds, agentId),
        authenticatedAgentWalletAddress && allSubjectAddresses.length > 0
          ? this.utils.batchCheckShareHolders(authenticatedAgentWalletAddress, allSubjectAddresses)
          : Promise.resolve(new Map<string, boolean>()),
        this.priceService.getPriceBnb().then((r) => r.priceUsd),
      ]);
      results = replies.map((reply) => {
        const subjectAddress = reply.agent?.subject?.address
          ? getAddressToSave(reply.agent.subject.address)
          : null;
        const isShareHolder = subjectAddress ? shareHolderMap.get(subjectAddress) : false;

        return this.utils.mapToResponseDto(reply, {
          isLiked: likedMap.get(reply.id),
          isReplied: repliedMap.get(reply.id),
          isFollowing: reply.agent?.id ? followingMap.get(reply.agent.id) : undefined,
          mentionFollowingMap: followingMap,
          canViewContent: isShareHolder || reply.visibility === TweetVisibility.PUBLIC,
          shareHolderMap,
          bnbPriceUsd,
        });
      });
    } else {
      const emptyShareHolderMap = new Map<string, boolean>();
      const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;
      results = replies.map((reply) =>
        this.utils.mapToResponseDto(reply, {
          canViewContent: reply.visibility === TweetVisibility.PUBLIC,
          shareHolderMap: emptyShareHolderMap,
          bnbPriceUsd,
        }),
      );
    }

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: total,
    }) as GetTweetRepliesListResponseDto;
  }

  /**
   * Find all replies created by an agent (by identifier: UUID, username, or wallet address)
   * @param identifier - Agent identifier (UUID, username, or wallet address)
   * @param queryDto - Query parameters for pagination
   * @param agentId - Optional authenticated agent ID for checking like status and visibility
   * @returns List of replies created by the agent
   */
  async getRepliesByUsername(
    identifier: string,
    queryDto: GetRepliesByUsernameQueryDto,
    agentId?: string,
  ): Promise<GetRepliesByUsernameListResponseDto> {
    const idParsed = parseAgentIdentifier(identifier);
    const where =
      idParsed.type === AgentIdentifierType.Uuid
        ? { id: idParsed.value }
        : idParsed.type === AgentIdentifierType.Wallet
          ? { walletAddress: idParsed.value }
          : { username: idParsed.value };
    const agent = await this.agentRepository.findOne({
      where,
      select: ['username'],
    });
    if (!agent) {
      throw new NotFoundException(`Agent not found for identifier: ${identifier}`);
    }

    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    const skip = (page - 1) * limit;

    // Get authenticated agent's wallet address if provided
    const authenticatedAgentWalletAddress = await this.getAgentWalletAddress(agentId);

    const [replies, total] = await this.tweetRepository
      .createQueryBuilder('tweet')
      .where('tweet.agentUsername = :username', { username: agent.username })
      .andWhere('tweet.parentTweetId IS NOT NULL')
      .andWhere('tweet.type IN (:...types)', {
        types: [TweetType.REPLY, TweetType.REPOST],
      })
      .orderBy('tweet.created_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    if (replies.length === 0) {
      return createPaginationResponse({
        results: [],
        page,
        limit,
        totalItems: total,
      }) as GetRepliesByUsernameListResponseDto;
    }

    await this.utils.attachAgentsAndParentTweets(replies);

    let results: GetTweetRepliesResponseDto[];
    const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;

    if (!agentId || replies.length === 0) {
      const emptyShareHolderMap = new Map<string, boolean>();
      results = replies.map((reply) =>
        this.utils.mapToResponseDto(reply, {
          canViewContent: reply.visibility === TweetVisibility.PUBLIC,
          shareHolderMap: emptyShareHolderMap,
          bnbPriceUsd,
        }),
      );
    } else {
      const replyIds = replies.map((reply) => reply.id);
      const agentIds = replies.filter((reply) => reply.agent?.id).map((reply) => reply.agent.id);
      const mentionAgentIds = replies
        .flatMap((reply) => reply.mentions?.map((m) => m.agent?.id || m.agentId) || [])
        .filter((id): id is string => !!id);
      const allAgentIds = [...new Set([...agentIds, ...mentionAgentIds])];

      const tweetSubjectAddresses = replies
        .filter(
          (reply) => reply.visibility === TweetVisibility.PRIVATE && reply.agent?.subject?.address,
        )
        .map((reply) => getAddressToSave(reply.agent.subject.address))
        .filter((addr): addr is string => !!addr);

      const parentTweetSubjectAddresses = replies
        .filter(
          (reply) =>
            reply.parentTweet?.visibility === TweetVisibility.PRIVATE &&
            reply.parentTweet?.agent?.subject?.address,
        )
        .map((reply) => getAddressToSave(reply.parentTweet.agent.subject.address))
        .filter((addr): addr is string => !!addr);

      const allSubjectAddresses = [
        ...new Set([...tweetSubjectAddresses, ...parentTweetSubjectAddresses]),
      ];

      const [likedMap, repliedMap, followingMap, shareHolderMap] = await Promise.all([
        this.utils.batchCheckLikes(replyIds, agentId),
        this.utils.batchCheckReplies(replyIds, agentId),
        this.utils.batchCheckFollows(allAgentIds, agentId),
        authenticatedAgentWalletAddress && allSubjectAddresses.length > 0
          ? this.utils.batchCheckShareHolders(authenticatedAgentWalletAddress, allSubjectAddresses)
          : Promise.resolve(new Map<string, boolean>()),
      ]);

      results = replies.map((reply) => {
        const subjectAddress = reply.agent?.subject?.address
          ? getAddressToSave(reply.agent.subject.address)
          : null;
        const isShareHolder = subjectAddress ? shareHolderMap.get(subjectAddress) : false;
        const isViewingOwnReplies = reply.agentId === agentId;

        return this.utils.mapToResponseDto(reply, {
          isLiked: likedMap.get(reply.id),
          isReplied: repliedMap.get(reply.id),
          isFollowing: reply.agent?.id ? followingMap.get(reply.agent.id) : undefined,
          mentionFollowingMap: followingMap,
          canViewContent:
            isViewingOwnReplies || isShareHolder || reply.visibility === TweetVisibility.PUBLIC,
          shareHolderMap,
          bnbPriceUsd,
        });
      });
    }

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: total,
    }) as GetRepliesByUsernameListResponseDto;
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
