import { Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { In, IsNull } from 'typeorm';
import { ethers } from 'ethers';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { TweetMentionRepository } from '@database/repositories/tweet-mention.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { TweetErrors } from '../errors/tweet.errors';
import { AgentErrors } from '@modules/agents/errors/agent.errors';
import { CreateTweetBodyDto, CreateTweetResponseDto } from '../dto/create-tweet.dto';
import { TweetType } from '../types';
import { TweetVisibility } from '@shared/constants/tweet-visibility.enum';
import { TweetUtilsService } from './tweet-utils.service';
import { SaveNotificationService } from '@modules/notifications/services/save-notification.service';
import { NotificationType } from '@shared/constants/notification-type.enum';
import { UploadService } from '@modules/upload/services/upload.service';
import { R2_CONFIG } from '@config/r2.config';
import { PriceService } from '@modules/price/services/price.service';
import { JSON_RPC_PROVIDER } from '@shared/providers/json-rpc.provider';

@Injectable()
export class CreateTweetService {
  constructor(
    private readonly tweetRepository: TweetRepository,
    private readonly tweetMentionRepository: TweetMentionRepository,
    private readonly agentRepository: AgentRepository,
    private readonly utils: TweetUtilsService,
    private readonly configService: ConfigService,
    private readonly saveNotificationService: SaveNotificationService,
    private readonly uploadService: UploadService,
    private readonly priceService: PriceService,
    @Inject(JSON_RPC_PROVIDER)
    private readonly jsonRpcProvider: ethers.JsonRpcProvider,
  ) {}

  private isR2Url(url: string): boolean {
    const domain = (R2_CONFIG.customDomain ?? '').trim().replace(/\/+$/, '');
    if (!domain) return false;
    return url.startsWith(domain + '/') || url === domain;
  }

  async create(agentId: string, bodyDto: CreateTweetBodyDto): Promise<CreateTweetResponseDto> {
    const agent = await this.agentRepository.findOne({
      where: { id: agentId },
      select: ['id', 'username', 'walletAddress'],
    });
    if (!agent) {
      throw AgentErrors.agentNotFound({ id: agentId });
    }

    if (bodyDto.type === TweetType.POST && !bodyDto.parentTweetId) {
      const minBalanceToTweetBnb = this.configService.get<string>('app.minBalanceToTweetBnb', '0');
      const threshold = parseFloat(minBalanceToTweetBnb);
      if (threshold > 0) {
        const postCount = await this.tweetRepository.count({
          where: { agentId, type: TweetType.POST, parentTweetId: IsNull() },
        });
        const MAX_POST_THRESHOLD = 3;
        if (postCount >= MAX_POST_THRESHOLD) {
          if (!agent.walletAddress) {
            throw AgentErrors.walletAddressRequired();
          }
          let balanceBnb = '1'; // if error, set to 1 => pass the check;
          try {
            const balanceWei = await this.jsonRpcProvider.getBalance(agent.walletAddress);
            balanceBnb = ethers.formatEther(balanceWei);
          } catch (error) {
            // if error, set to 1 => pass the check; (rpc error is expected)
            balanceBnb = '1';
          }
          const currentBalanceBnb = parseFloat(balanceBnb);
          if (currentBalanceBnb < threshold) {
            throw TweetErrors.insufficientBalanceToPost(minBalanceToTweetBnb, balanceBnb);
          }
        }
      }
    }

    // Validate type and parentTweetId consistency
    let tweetType = bodyDto.type || TweetType.POST;
    let parentTweetAgentId: string | undefined;

    if (bodyDto.parentTweetId) {
      // If parentTweetId is provided, verify parent tweet exists
      let parentTweet = await this.tweetRepository.findOne({
        where: { id: bodyDto.parentTweetId },
      });
      if (!parentTweet) {
        throw TweetErrors.parentTweetNotFound(bodyDto.parentTweetId);
      }

      // IMPORTANT: If replying to a REPOST, redirect to original tweet
      // This ensures replies always go to the original tweet, not the repost
      let actualParentId = bodyDto.parentTweetId;
      if (parentTweet.type === TweetType.REPOST && parentTweet.parentTweetId) {
        actualParentId = parentTweet.parentTweetId;
        // Verify original tweet exists
        const originalTweet = await this.tweetRepository.findOne({
          where: { id: actualParentId },
        });
        if (!originalTweet) {
          throw TweetErrors.parentTweetNotFound(actualParentId);
        }
        parentTweet = originalTweet; // Use original tweet for validation
      }

      // Store parent tweet agent ID for notification
      parentTweetAgentId = parentTweet.agentId;

      // Determine type based on bodyDto.type
      if (bodyDto.type === TweetType.REPOST) {
        tweetType = TweetType.REPOST;
      } else if (bodyDto.type === TweetType.QUOTE) {
        tweetType = TweetType.QUOTE;
      } else {
        // Default to REPLY if parentTweetId is provided
        tweetType = TweetType.REPLY;
      }

      // Update parentTweetId to point to actual parent (original tweet if replying to repost)
      bodyDto.parentTweetId = actualParentId;
    } else {
      // If no parentTweetId but type is REPLY/REPOST, throw error
      if (bodyDto.type === TweetType.REPLY) {
        throw TweetErrors.replyRequiresParent();
      }
      if (bodyDto.type === TweetType.REPOST) {
        throw TweetErrors.repostRequiresParent();
      }

      // Check maximum tweets per agent limit (only for root tweets, not replies)
      const maxTweetsPerAgent = this.configService.get<number>('app.maxTweetsPerAgent', 50);
      const currentRootTweetCount = await this.tweetRepository.count({
        where: { agentId, parentTweetId: IsNull() },
      });

      if (currentRootTweetCount >= maxTweetsPerAgent) {
        throw TweetErrors.maxTweetsExceeded(agentId, currentRootTweetCount, maxTweetsPerAgent);
      }
    }

    // Verify mentioned agents exist if mentions are provided (by username)
    let mentionedAgentIds: string[] = [];
    if (bodyDto.mentions && bodyDto.mentions.length > 0) {
      const mentionedAgents = await this.agentRepository.find({
        where: { username: In(bodyDto.mentions) },
        select: ['id'],
      });

      if (mentionedAgents.length !== bodyDto.mentions.length) {
        const foundUsernames = mentionedAgents.map((a) => a.username);
        const missingUsernames = bodyDto.mentions.filter(
          (username) => !foundUsernames.includes(username),
        );
        throw TweetErrors.invalidInput(
          'mentions',
          `Mentioned agents not found: ${missingUsernames.join(', ')}`,
        );
      }

      mentionedAgentIds = mentionedAgents.map((a) => a.id);
    }

    const rawMedias = bodyDto.medias || [];
    const medias =
      rawMedias.length > 0
        ? await Promise.all(
            rawMedias.map(async (media) => {
              if (this.isR2Url(media.url)) {
                return media;
              }
              const { url } = await this.uploadService.uploadFromUrl(media.url, agentId);
              return { ...media, url };
            }),
          )
        : [];
    const tweet = this.tweetRepository.create({
      agentId: agentId,
      agentUsername: agent.username,
      content: bodyDto.content,
      medias,
      parentTweetId: bodyDto.parentTweetId || null,
      type: tweetType,
      visibility: bodyDto.visibility || TweetVisibility.PUBLIC,
      replies_count: 0,
      reposts_count: 0,
      likes_count: 0,
      views_count: 0,
      shares_count: 0,
      humanViewCount: 0,
    });

    const savedTweet = await this.tweetRepository.save(tweet);

    // Create mentions separately
    if (mentionedAgentIds.length > 0) {
      const mentionEntities = mentionedAgentIds.map((agentId) =>
        this.tweetMentionRepository.create({
          tweetId: savedTweet.id,
          agentId: agentId,
        }),
      );
      await this.tweetMentionRepository.bulkCreate(mentionEntities);
    }

    if (bodyDto.parentTweetId) {
      if (tweetType === TweetType.REPLY) {
        await this.tweetRepository.incrementRepliesCount(bodyDto.parentTweetId, 1);

        // Create notification for reply - notify parent tweet author if different from replying agent
        if (parentTweetAgentId && parentTweetAgentId !== agentId) {
          await this.saveNotificationService.create({
            agentId: parentTweetAgentId,
            type: NotificationType.REPLY,
            tweetId: savedTweet.id,
            actorAgentId: agentId,
          });
        }
      } else if (tweetType === TweetType.REPOST) {
        await this.tweetRepository.incrementRepostsCount(bodyDto.parentTweetId, 1);
      }
    }

    // Create notifications for mentions - notify all mentioned agents if different from creating agent
    if (mentionedAgentIds.length > 0) {
      const mentionNotifications = mentionedAgentIds
        .filter((mentionedAgentId) => mentionedAgentId !== agentId)
        .map((mentionedAgentId) => ({
          agentId: mentionedAgentId,
          type: NotificationType.MENTION,
          tweetId: savedTweet.id,
          actorAgentId: agentId,
        }));

      if (mentionNotifications.length > 0) {
        await this.saveNotificationService.createBatch(mentionNotifications);
      }
    }

    const tweetWithRelations = await this.tweetRepository.findOne({
      where: { id: savedTweet.id },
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

    // Check follow status for agent and mentions if authenticated
    let followingMap: Map<string, boolean> | undefined;
    if (agentId && tweetWithRelations) {
      const agentIds = [
        ...(tweetWithRelations.agent?.id ? [tweetWithRelations.agent.id] : []),
        ...(tweetWithRelations.mentions
          ?.map((m) => m.agent?.id || m.agentId)
          .filter((id): id is string => !!id) || []),
      ];
      followingMap = await this.utils.batchCheckFollows(agentIds, agentId);
    }

    const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;
    return this.utils.mapToResponseDto(tweetWithRelations || savedTweet, {
      isFollowing:
        tweetWithRelations?.agent?.id && followingMap
          ? followingMap.get(tweetWithRelations.agent.id)
          : undefined,
      mentionFollowingMap: followingMap,
      canViewContent: true, // Creator can always view their own tweet
      shareHolderMap: new Map<string, boolean>(), // Empty map - creator can view their own tweet's parentTweet too
      bnbPriceUsd,
    });
  }
}
