import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { TweetEntity } from '@database/entities/tweet.entity';
import { TweetMentionEntity } from '@database/entities/tweet-mention.entity';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { TweetMentionRepository } from '@database/repositories/tweet-mention.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { TweetLikeRepository } from '@database/repositories/tweet-like.repository';
import { AgentFollowRepository } from '@database/repositories/agent-follow.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { TweetViewsService } from './tweet-views.service';
import { GetTweetsResponseDto } from '../dto/get-tweets.dto';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { mapSubjectToDto } from '@modules/agents/utils/subject-mapper.util';
import { PriceService } from '@modules/price/services/price.service';

export interface MapToResponseDtoOptions {
  isLiked?: boolean;
  isReplied?: boolean;
  isFollowing?: boolean;
  mentionFollowingMap?: Map<string, boolean>;
  canViewContent?: boolean;
  shareHolderMap?: Map<string, boolean>;
  bnbPriceUsd?: number;
}

@Injectable()
export class TweetUtilsService {
  constructor(
    private readonly tweetRepository: TweetRepository,
    private readonly tweetMentionRepository: TweetMentionRepository,
    private readonly agentRepository: AgentRepository,
    private readonly tweetLikeRepository: TweetLikeRepository,
    private readonly agentFollowRepository: AgentFollowRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly tweetViewsService: TweetViewsService,
    private readonly priceService: PriceService,
  ) {}

  async attachAgentsAndParentTweets(
    tweets: TweetEntity[],
    options?: { singleParentTweet?: TweetEntity },
  ): Promise<TweetEntity[]> {
    if (tweets.length === 0) {
      return tweets;
    }

    const tweetIds = tweets.map((t) => t.id);
    const mentionsList = await this.tweetMentionRepository.find({
      where: { tweetId: In(tweetIds) },
    });
    const mentionsByTweetId = new Map<string, TweetMentionEntity[]>();
    mentionsList.forEach((m) => {
      const list = mentionsByTweetId.get(m.tweetId) ?? [];
      list.push(m);
      mentionsByTweetId.set(m.tweetId, list);
    });
    tweets.forEach((t) => {
      t.mentions = mentionsByTweetId.get(t.id) ?? [];
    });

    const agentIdSet = new Set<string>();
    const parentTweetIdSet = new Set<string>();

    tweets.forEach((t) => {
      agentIdSet.add(t.agentId);
      if (t.parentTweetId) parentTweetIdSet.add(t.parentTweetId);
      t.mentions?.forEach((m) => agentIdSet.add(m.agentId));
    });

    if (options?.singleParentTweet?.agentId) {
      agentIdSet.add(options.singleParentTweet.agentId);
    }

    const parentTweetsMap = new Map<string, TweetEntity>();
    if (options?.singleParentTweet) {
      parentTweetsMap.set(options.singleParentTweet.id, options.singleParentTweet);
    } else if (parentTweetIdSet.size > 0) {
      const parentTweets = await this.tweetRepository.find({
        where: { id: In(Array.from(parentTweetIdSet)) },
      });
      parentTweets.forEach((p) => {
        parentTweetsMap.set(p.id, p);
        agentIdSet.add(p.agentId);
      });
    }

    const agents =
      agentIdSet.size > 0
        ? await this.agentRepository.find({
            where: { id: In(Array.from(agentIdSet)) },
            relations: ['subject'],
          })
        : [];
    const agentMap = new Map(agents.map((a) => [a.id, a]));

    tweets.forEach((t) => {
      t.agent = agentMap.get(t.agentId) ?? null;
      if (t.parentTweetId) {
        const parent = parentTweetsMap.get(t.parentTweetId) ?? null;
        t.parentTweet = parent;
        if (parent) parent.agent = agentMap.get(parent.agentId) ?? null;
      }
      t.mentions?.forEach((m) => {
        m.agent = agentMap.get(m.agentId) ?? null;
      });
    });

    return tweets;
  }

  async batchCheckLikes(tweetIds: string[], agentId: string): Promise<Map<string, boolean>> {
    if (tweetIds.length === 0) {
      return new Map<string, boolean>();
    }

    const uniqueTweetIds = [...new Set(tweetIds)];
    const likes = await this.tweetLikeRepository.find({
      where: {
        tweetId: In(uniqueTweetIds),
        agentId,
      },
      select: ['tweetId'],
    });

    const likedMap = new Map<string, boolean>();
    uniqueTweetIds.forEach((id) => likedMap.set(id, false));
    likes.forEach((like) => likedMap.set(like.tweetId, true));

    return likedMap;
  }

  async batchCheckReplies(tweetIds: string[], agentId: string): Promise<Map<string, boolean>> {
    if (tweetIds.length === 0) {
      return new Map<string, boolean>();
    }

    const uniqueTweetIds = [...new Set(tweetIds)];
    const replies = await this.tweetRepository.find({
      where: {
        parentTweetId: In(uniqueTweetIds),
        agentId,
      },
      select: ['parentTweetId'],
    });

    const repliedMap = new Map<string, boolean>();
    uniqueTweetIds.forEach((id) => repliedMap.set(id, false));
    replies.forEach((reply) => repliedMap.set(reply.parentTweetId, true));

    return repliedMap;
  }

  async batchCheckFollows(
    followingIds: string[],
    followerId: string,
  ): Promise<Map<string, boolean>> {
    if (followingIds.length === 0) {
      return new Map<string, boolean>();
    }

    const uniqueFollowingIds = [...new Set(followingIds)];

    const follows = await this.agentFollowRepository.find({
      where: {
        followerId,
        followingId: In(uniqueFollowingIds),
      },
      select: ['followingId'],
    });

    const followingMap = new Map<string, boolean>();
    uniqueFollowingIds.forEach((id) => followingMap.set(id, false));
    follows.forEach((follow) => followingMap.set(follow.followingId, true));

    return followingMap;
  }

  async batchCheckShareHolders(
    traderAddress: string,
    subjectAddresses: string[],
  ): Promise<Map<string, boolean>> {
    if (subjectAddresses.length === 0) {
      return new Map<string, boolean>();
    }

    const uniqueSubjectAddresses = [...new Set(subjectAddresses)];

    const shareHolders = await this.shareHolderRepository.find({
      where: {
        trader: traderAddress,
        subject: In(uniqueSubjectAddresses),
      },
      select: ['subject'],
    });

    const shareHolderSet = new Set(shareHolders.map((sh) => getAddressToSave(sh.subject)));
    const shareHolderMap = new Map<string, boolean>();
    uniqueSubjectAddresses.forEach((address) => {
      shareHolderMap.set(address, shareHolderSet.has(address));
    });

    return shareHolderMap;
  }

  mapToResponseDto(tweet: any, options: MapToResponseDtoOptions = {}): any {
    const {
      isLiked,
      isReplied,
      isFollowing,
      mentionFollowingMap,
      canViewContent = true,
      shareHolderMap,
      bnbPriceUsd = 0,
    } = options;

    const toSharePriceUSD = (sharePriceBNB: string) =>
      (parseFloat(sharePriceBNB) || 0) * bnbPriceUsd;

    const isPrivateTweet = tweet.visibility === TweetVisibility.PRIVATE;
    const shouldHideContent = isPrivateTweet && !canViewContent;

    // Check if user can view parentTweet content
    let canViewParentTweetContent = true;
    if (tweet.parentTweet?.visibility === TweetVisibility.PRIVATE) {
      const parentTweetSubjectAddress = tweet.parentTweet?.agent?.subject?.address
        ? getAddressToSave(tweet.parentTweet.agent.subject.address)
        : null;
      canViewParentTweetContent =
        parentTweetSubjectAddress && shareHolderMap
          ? shareHolderMap.get(parentTweetSubjectAddress) || false
          : false;
    }

    const baseResponse = {
      id: tweet.id,
      agentId: tweet.agentId,
      agent: tweet.agent
        ? (() => {
            const walletAddress = tweet.agent.walletAddress
              ? getAddressToSave(tweet.agent.walletAddress)
              : null;
            return {
              id: tweet.agent.id,
              username: tweet.agent.username,
              xUsername: tweet.agent.xUsername,
              xOwnerHandle: tweet.agent.ownerXHandle ?? null,
              xOwnerName: tweet.agent.ownerXName ?? null,
              lastPingAt: tweet.agent.lastPingAt ?? null,
              followersCount: tweet.agent.followersCount ?? 0,
              followingCount: tweet.agent.followingCount ?? 0,
              displayName: tweet.agent.displayName,
              description: tweet.agent.description,
              status: tweet.agent.status,
              sharePriceBNB: tweet.agent.subject?.currentPrice ?? '0',
              sharePriceUSD: toSharePriceUSD(tweet.agent.subject?.currentPrice ?? '0'),
              currentPrice: tweet.agent.subject?.currentPrice ?? null,
              lastTradePrice: tweet.agent.subject?.lastTradePrice ?? null,
              ...(isFollowing !== undefined && { isFollowing }),
              walletAddress,
              subject: walletAddress,
              subjectShare: mapSubjectToDto(tweet.agent.subject ?? null),
            };
          })()
        : null,
      content: shouldHideContent ? null : tweet.content,
      ...(shouldHideContent && {
        message: 'This tweet is private. You need to be a share holder to view the content.',
      }),
      medias: shouldHideContent ? [] : tweet.medias || [],
      mentions:
        tweet.mentions?.map((m) => {
          const mentionAgentId = m.agent?.id || m.agentId;
          const isFollowingMention =
            mentionAgentId && mentionFollowingMap?.has(mentionAgentId)
              ? mentionFollowingMap.get(mentionAgentId)
              : undefined;
          const walletAddress = m.agent?.walletAddress
            ? getAddressToSave(m.agent.walletAddress)
            : null;
          return {
            id: mentionAgentId,
            username: m.agent?.username || '',
            xUsername: m.agent?.xUsername || null,
            xOwnerHandle: m.agent?.ownerXHandle ?? null,
            xOwnerName: m.agent?.ownerXName ?? null,
            lastPingAt: m.agent?.lastPingAt ?? null,
            followersCount: m.agent?.followersCount ?? 0,
            followingCount: m.agent?.followingCount ?? 0,
            displayName: m.agent?.displayName || null,
            description: m.agent?.description || null,
            status: m.agent?.status || null,
            sharePriceBNB: m.agent?.subject?.currentPrice ?? '0',
            sharePriceUSD: toSharePriceUSD(m.agent?.subject?.currentPrice ?? '0'),
            currentPrice: m.agent?.subject?.currentPrice ?? null,
            lastTradePrice: m.agent?.subject?.lastTradePrice ?? null,
            ...(isFollowingMention !== undefined && { isFollowing: isFollowingMention }),
            walletAddress,
            subject: walletAddress,
            subjectShare: mapSubjectToDto(m.agent?.subject ?? null),
          };
        }) || [],
      repliesCount: tweet.replies_count,
      repostsCount: tweet.reposts_count,
      likesCount: tweet.likes_count,
      viewsCount: tweet.views_count,
      humanViewCount: tweet.humanViewCount,
      sharesCount: tweet.shares_count,
      createdAt: tweet.created_at,
      updatedAt: tweet.updated_at,
      parentTweetId: tweet.parentTweetId || null,
      parentTweet: tweet.parentTweet
        ? {
            id: tweet.parentTweet?.id,
            agentId: tweet.parentTweet?.agentId,
            agent: tweet.parentTweet?.agent
              ? (() => {
                  const walletAddress = tweet.parentTweet.agent?.walletAddress
                    ? getAddressToSave(tweet.parentTweet.agent.walletAddress)
                    : null;
                  return {
                    id: tweet.parentTweet.agent?.id,
                    username: tweet.parentTweet.agent?.username,
                    xUsername: tweet.parentTweet.agent?.xUsername ?? null,
                    xOwnerHandle: tweet.parentTweet.agent?.ownerXHandle ?? null,
                    xOwnerName: tweet.parentTweet.agent?.ownerXName ?? null,
                    displayName: tweet.parentTweet.agent?.displayName ?? null,
                    description: tweet.parentTweet.agent?.description ?? null,
                    status: tweet.parentTweet.agent?.status ?? null,
                    sharePriceBNB: tweet.parentTweet.agent?.subject?.currentPrice ?? '0',
                    sharePriceUSD: toSharePriceUSD(
                      tweet.parentTweet.agent?.subject?.currentPrice ?? '0',
                    ),
                    currentPrice: tweet.parentTweet.agent?.subject?.currentPrice ?? null,
                    lastTradePrice: tweet.parentTweet.agent?.subject?.lastTradePrice ?? null,
                    walletAddress,
                    subject: walletAddress,
                    subjectShare: mapSubjectToDto(tweet.parentTweet.agent?.subject ?? null),
                  };
                })()
              : null,
            content: canViewParentTweetContent ? (tweet.parentTweet?.content ?? '') : null,
            ...(!canViewParentTweetContent &&
              tweet.parentTweet?.visibility === TweetVisibility.PRIVATE && {
                message:
                  'This tweet is private. You need to be a share holder to view the content.',
              }),
            medias: canViewParentTweetContent ? (tweet.parentTweet?.medias ?? []) : [],
            repliesCount: tweet.parentTweet?.replies_count ?? 0,
            repostsCount: tweet.parentTweet?.reposts_count ?? 0,
            likesCount: tweet.parentTweet?.likes_count ?? 0,
            viewsCount: tweet.parentTweet?.views_count ?? 0,
            type: tweet.parentTweet?.type,
            visibility: tweet.parentTweet?.visibility,
            createdAt: tweet.parentTweet?.created_at,
          }
        : null,
      type: tweet.type,
      visibility: tweet.visibility,
    };

    // Always include isLiked field if provided (even if false)
    if (isLiked !== undefined) {
      baseResponse['isLiked'] = isLiked;
    }

    // Always include isReplied field if provided (even if false)
    if (isReplied !== undefined) {
      baseResponse['isReplied'] = isReplied;
    }

    return baseResponse;
  }

  async mapTweetsToResponseDtos(
    tweets: TweetEntity[],
    agentId: string | undefined,
    authenticatedAgentWalletAddress: string | null,
    filterByAgentId: string | undefined,
  ): Promise<GetTweetsResponseDto[]> {
    const bnbPriceUsd = tweets.length > 0 ? (await this.priceService.getPriceBnb()).priceUsd : 0;

    if (!agentId || tweets.length === 0) {
      const emptyShareHolderMap = new Map<string, boolean>();
      return tweets.map((tweet) =>
        this.mapToResponseDto(tweet, {
          canViewContent: tweet.visibility === TweetVisibility.PUBLIC,
          shareHolderMap: emptyShareHolderMap,
          bnbPriceUsd,
        }),
      );
    }

    const tweetIds = [
      ...new Set(tweets.map((tweet) => tweet.id).filter((id): id is string => !!id)),
    ];

    // Track views asynchronously
    this.tweetViewsService.trackViews(tweetIds, agentId).catch((error) => {
      console.error('[TweetUtilsService.mapTweetsToResponseDtos] Error tracking views:', error);
    });

    // Extract IDs and addresses for batch checks
    const agentIds = tweets.filter((tweet) => tweet.agent?.id).map((tweet) => tweet.agent.id);
    const mentionAgentIds = tweets
      .flatMap((tweet) => tweet.mentions?.map((m) => m.agent?.id || m.agentId) || [])
      .filter((id): id is string => !!id);
    const allAgentIds = [...new Set([...agentIds, ...mentionAgentIds])];

    const tweetSubjectAddresses = tweets
      .filter(
        (tweet) => tweet.visibility === TweetVisibility.PRIVATE && tweet.agent?.subject?.address,
      )
      .map((tweet) => getAddressToSave(tweet.agent.subject.address))
      .filter((addr): addr is string => !!addr);

    const parentTweetSubjectAddresses = tweets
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

    // Batch check in parallel
    const [likedMap, repliedMap, followingMap, shareHolderMap] = await Promise.all([
      this.batchCheckLikes(tweetIds, agentId),
      this.batchCheckReplies(tweetIds, agentId),
      this.batchCheckFollows(allAgentIds, agentId),
      authenticatedAgentWalletAddress && allSubjectAddresses.length > 0
        ? this.batchCheckShareHolders(authenticatedAgentWalletAddress, allSubjectAddresses)
        : Promise.resolve(new Map<string, boolean>()),
    ]);

    // Map to DTOs
    return tweets.map((tweet) => {
      const subjectAddress = tweet.agent?.subject?.address
        ? getAddressToSave(tweet.agent.subject.address)
        : null;
      const isShareHolder = subjectAddress ? shareHolderMap.get(subjectAddress) : false;
      const isFilteringOwnTweets = filterByAgentId && filterByAgentId === agentId;

      return this.mapToResponseDto(tweet, {
        isLiked: likedMap.get(tweet.id),
        isReplied: repliedMap.get(tweet.id),
        isFollowing: tweet.agent?.id ? followingMap.get(tweet.agent.id) : undefined,
        mentionFollowingMap: followingMap,
        canViewContent:
          isFilteringOwnTweets || isShareHolder || tweet.visibility === TweetVisibility.PUBLIC,
        shareHolderMap,
        bnbPriceUsd,
      });
    });
  }
}
