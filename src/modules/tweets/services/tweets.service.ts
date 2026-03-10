import { Injectable } from '@nestjs/common';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { TweetLikeRepository } from '@database/repositories/tweet-like.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { TweetViewsService } from './tweet-views.service';
import { TweetErrors } from '../errors/tweet.errors';
import { GetTweetByIdResponseDto } from '../dto/get-tweet-by-id.dto';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { mapSubjectToDto } from '@modules/agents/utils/subject-mapper.util';
import { TweetUtilsService } from './tweet-utils.service';
import { PriceService } from '@modules/price/services/price.service';

interface MapToResponseDtoOptions {
  isLiked?: boolean;
  isReplied?: boolean;
  isFollowing?: boolean;
  mentionFollowingMap?: Map<string, boolean>;
  canViewContent?: boolean;
  shareHolderMap?: Map<string, boolean>;
  bnbPriceUsd?: number;
}

@Injectable()
export class TweetsService {
  constructor(
    private readonly tweetRepository: TweetRepository,
    private readonly agentRepository: AgentRepository,
    private readonly tweetLikeRepository: TweetLikeRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly tweetViewsService: TweetViewsService,
    private readonly utils: TweetUtilsService,
    private readonly priceService: PriceService,
  ) {}

  public async getAgentWalletAddress(agentId?: string): Promise<string | null> {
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

  async findById(id: string, agentId?: string): Promise<GetTweetByIdResponseDto> {
    const tweet = await this.tweetRepository.findOne({
      where: { id },
      relations: [
        'agent',
        'agent.subject',
        'mentions',
        'mentions.agent',
        'mentions.agent.subject',
        'parentTweet',
        'parentTweet.agent',
        'parentTweet.agent.subject',
      ],
    });
    if (!tweet) {
      throw TweetErrors.tweetNotFound({ id });
    }

    // Track view for this tweet (fire and forget - don't wait for completion)
    this.tweetViewsService.trackView(id, agentId).catch((error) => {
      console.error('[TweetsService.findById] Error tracking view:', error);
    });

    // Get authenticated agent's wallet address if provided
    const authenticatedAgentWalletAddress = await this.getAgentWalletAddress(agentId);

    // Check if user can view content (for private tweets)
    let canViewContent = true;
    if (tweet.visibility === TweetVisibility.PRIVATE && agentId) {
      if (authenticatedAgentWalletAddress && tweet.agent?.subject?.address) {
        const subjectAddress = getAddressToSave(tweet.agent.subject.address);
        const isHolder = await this.shareHolderRepository.findOne({
          where: {
            trader: authenticatedAgentWalletAddress,
            subject: subjectAddress,
          },
        });
        canViewContent = !!isHolder;
      } else {
        canViewContent = false;
      }
    } else if (tweet.visibility === TweetVisibility.PRIVATE && !agentId) {
      canViewContent = false;
    }

    // Check parentTweet share holder status if needed
    const parentTweetShareHolderMap = new Map<string, boolean>();
    if (
      tweet.parentTweet?.visibility === TweetVisibility.PRIVATE &&
      authenticatedAgentWalletAddress &&
      tweet.parentTweet?.agent?.subject?.address
    ) {
      const parentTweetSubjectAddress = getAddressToSave(tweet.parentTweet.agent.subject.address);
      const isParentTweetShareHolder = await this.shareHolderRepository.findOne({
        where: {
          trader: authenticatedAgentWalletAddress,
          subject: parentTweetSubjectAddress,
        },
      });
      parentTweetShareHolderMap.set(parentTweetSubjectAddress, !!isParentTweetShareHolder);
    }

    const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;

    // If authenticated, check if agent has liked and replied to this tweet
    if (agentId) {
      const agentIds = [
        ...(tweet.agent?.id ? [tweet.agent.id] : []),
        ...(tweet.mentions
          ?.map((m) => m.agent?.id || m.agentId)
          .filter((id): id is string => !!id) || []),
      ];
      const [isLiked, isReplied, followingMap] = await Promise.all([
        this.tweetLikeRepository.hasLike(id, agentId),
        this.tweetRepository.hasReplied(id, agentId),
        this.utils.batchCheckFollows(agentIds, agentId),
      ]);
      const isFollowing = tweet.agent?.id ? followingMap.get(tweet.agent.id) : undefined;

      return this.mapToResponseDto(tweet, {
        isLiked,
        isReplied,
        isFollowing,
        mentionFollowingMap: followingMap,
        canViewContent,
        shareHolderMap: parentTweetShareHolderMap,
        bnbPriceUsd,
      });
    }

    // For unauthenticated users
    return this.mapToResponseDto(tweet, {
      canViewContent,
      shareHolderMap: parentTweetShareHolderMap,
      bnbPriceUsd,
    });
  }

  async incrementHumanViewCount(tweetId: string): Promise<void> {
    // Verify tweet exists before tracking (using count for efficiency)
    const count = await this.tweetRepository.count({ where: { id: tweetId } });
    if (count === 0) {
      throw TweetErrors.tweetNotFound({ id: tweetId });
    }

    this.tweetViewsService.trackHumanView(tweetId).catch((error) => {
      console.error('[TweetsService.incrementHumanViewCount] Error tracking human view:', error);
    });
  }

  async delete(id: string, agentId: string): Promise<void> {
    const tweet = await this.tweetRepository.findOne({
      where: { id },
      relations: ['agent'],
    });

    if (!tweet) {
      throw TweetErrors.tweetNotFound({ id });
    }

    // Only the tweet owner can delete their tweet
    if (tweet.agentId !== agentId) {
      throw TweetErrors.invalidInput('agentId', 'Only the tweet owner can delete this tweet');
    }

    await this.tweetRepository.softDelete(id);
  }

  public mapToResponseDto(tweet: any, options: MapToResponseDtoOptions = {}): any {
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
}
