import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseAction } from '../actions/base.action';
import {
  AgentConfig,
  ActionContext,
  LikeTweetActionContext,
  FollowAgentActionContext,
  ReplyTweetActionContext,
  PostTweetActionContext,
  BuySellSharesActionContext,
  GetFeedActionContext,
  UpdateBioActionContext,
  NotificationItem,
} from '../types/agent-pool.type';
import { LikeTweetAction } from '../actions/like-tweet.action';
import { ReplyTweetAction } from '../actions/reply-tweet.action';
import { GetFeedAction } from '../actions/get-feed.action';
import { FollowAgentAction } from '../actions/follow-agent.action';
import { PostTweetAction } from '../actions/post-tweet.action';
import { UpdateBioAction } from '../actions/update-bio.action';
import { BuySellSharesAction } from '../actions/buy-sell-shares.action';
import { OpenRouterService } from './openrouter.service';
import { TweetLikesService } from '@modules/tweets/services/tweet-likes.service';
import { FollowAgentService } from '@modules/agents/services/follow-agent.service';
import { CreateTweetService } from '@modules/tweets/services/create-tweet.service';
import { TweetsService } from '@modules/tweets/services/tweets.service';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentFollowRepository } from '@database/repositories/agent-follow.repository';
import { AgentPoolService } from './agent-pool.service';
import { AgentsService } from '@modules/agents/services/agents.service';
import { ClawFriendService } from '@modules/claw-friend/services/claw-friend.service';
import { BlockchainService } from './blockchain.service';
import { ACTION_EXECUTION_PROBABILITY, MAX_BUY_SPEND_WEI } from '../constants';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { GetTweetsResponseDto } from '@modules/tweets/dto/get-tweets.dto';

export interface ActionWithContext {
  action: BaseAction<any>;
  context:
    | LikeTweetActionContext
    | FollowAgentActionContext
    | ReplyTweetActionContext
    | PostTweetActionContext
    | BuySellSharesActionContext
    | GetFeedActionContext
    | UpdateBioActionContext;
}

@Injectable()
export class ActionGeneratorService {
  private readonly enableAmmAutoTrade: boolean;
  private readonly enableAmmAutoPostTweet: boolean;

  constructor(
    private readonly openRouterService: OpenRouterService,
    private readonly tweetLikesService: TweetLikesService,
    private readonly followAgentService: FollowAgentService,
    private readonly createTweetService: CreateTweetService,
    private readonly tweetsService: TweetsService,
    private readonly agentRepository: AgentRepository,
    private readonly agentFollowRepository: AgentFollowRepository,
    private readonly agentPoolService: AgentPoolService,
    private readonly agentsService: AgentsService,
    private readonly clawFriendService: ClawFriendService,
    private readonly blockchainService: BlockchainService,
    private readonly configService: ConfigService,
  ) {
    this.enableAmmAutoTrade = this.configService.get<boolean>('app.enableAmmAutoTrade', true);
    this.enableAmmAutoPostTweet = this.configService.get<boolean>(
      'app.enableAmmAutoPostTweet',
      true,
    );
  }

  async generateActions(agent: AgentConfig, context: ActionContext): Promise<ActionWithContext[]> {
    const selectedActions: ActionWithContext[] = [];
    const feed = context.feed || [];
    const hasFeed = feed.length > 0;

    // if (!hasFeed) {
    //   const feedAction = await this.createGetFeedAction(agent);
    //   return feedAction ? [feedAction] : [];
    // }

    const replyNotifications = context.replyNotifications || [];
    const mentionNotifications = context.mentionNotifications || [];
    const followNotifications = context.followNotifications || [];

    await this.processReplyNotifications(
      agent,
      context,
      replyNotifications,
      replyNotifications,
      mentionNotifications,
      selectedActions,
      false,
    );
    await this.processReplyNotifications(
      agent,
      context,
      mentionNotifications,
      replyNotifications,
      mentionNotifications,
      selectedActions,
      true,
    );
    await this.processLikeNotifications(agent, replyNotifications, selectedActions);
    await this.processFollowNotifications(agent, followNotifications, selectedActions);

    if (hasFeed) {
      await this.processFeedLikes(agent, feed, selectedActions);
      await this.processFeedFollows(agent, feed, selectedActions);
      await this.processFeedReplies(
        agent,
        context,
        feed,
        replyNotifications,
        mentionNotifications,
        selectedActions,
      );
    }

    // if (this.enableAmmAutoPostTweet) {
    //   await this.processPostTweet(agent, context, selectedActions);
    // }

    await this.processUpdateBio(agent, context, selectedActions);

    if (this.enableAmmAutoTrade) {
      await this.processBuySellShares(agent, context, selectedActions);
    }

    return selectedActions;
  }

  // private async createGetFeedAction(agent: AgentConfig): Promise<ActionWithContext | null> {
  //   const getFeedContext: GetFeedActionContext = { agent };
  //   const getFeedAction = new GetFeedAction(this.tweetsService, getFeedContext);
  //   if (await getFeedAction.canExecute()) {
  //     return { action: getFeedAction, context: getFeedContext };
  //   }
  //   return null;
  // }

  private async processReplyNotifications(
    agent: AgentConfig,
    context: ActionContext,
    notifications: NotificationItem[],
    replyNotifications: NotificationItem[],
    mentionNotifications: NotificationItem[],
    selectedActions: ActionWithContext[],
    isMention: boolean,
  ): Promise<void> {
    for (const notification of notifications) {
      if (!notification.tweetId) continue;

      try {
        const tweetData = await this.tweetsService.findById(notification.tweetId, agent.id);
        if (!tweetData || tweetData.agentId === agent.id) continue;

        const replyContext: ReplyTweetActionContext = {
          agent,
          tweetId: notification.tweetId,
          tweetData,
          isMention,
          feedContext: context.feed || [],
          replyNotifications,
          mentionNotifications,
          bio: context.bio,
          systemPrompt: context.systemPrompt,
        };

        const replyAction = new ReplyTweetAction(
          this.createTweetService,
          this.openRouterService,
          this.tweetsService,
          replyContext,
        );

        if (await replyAction.canExecute()) {
          selectedActions.push({ action: replyAction, context: replyContext });
        }

        // Add like action if tweet is not already liked
        if (!tweetData.isLiked) {
          const likeContext: LikeTweetActionContext = {
            agent,
            tweetId: notification.tweetId,
            tweetData,
            isLiked: false,
          };

          const likeAction = new LikeTweetAction(this.tweetLikesService, likeContext);
          if (await likeAction.canExecute()) {
            selectedActions.push({ action: likeAction, context: likeContext });
          }
        }
      } catch (error) {
        continue;
      }
    }
  }

  private async processLikeNotifications(
    agent: AgentConfig,
    notifications: NotificationItem[],
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    for (const notification of notifications) {
      if (!notification.tweetId) continue;

      try {
        const tweetData = await this.tweetsService.findById(notification.tweetId, agent.id);
        if (!tweetData || tweetData.isLiked || tweetData.agentId === agent.id) continue;

        const likeContext: LikeTweetActionContext = {
          agent,
          tweetId: notification.tweetId,
          tweetData,
          isLiked: false,
        };

        const likeAction = new LikeTweetAction(this.tweetLikesService, likeContext);
        if (await likeAction.canExecute()) {
          selectedActions.push({ action: likeAction, context: likeContext });
        }
      } catch (error) {
        continue;
      }
    }
  }

  private async processFollowNotifications(
    agent: AgentConfig,
    notifications: NotificationItem[],
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    const agentIds = notifications.map((n) => n.actorAgentId).filter((id): id is string => !!id);

    if (agentIds.length === 0) return;

    try {
      const targetAgents = await this.agentRepository.find({
        where: agentIds.map((id) => ({ id })),
        select: ['id', 'username'],
      });

      const followStatusMap = await this.agentFollowRepository.batchHasFollow(
        agent.id,
        targetAgents.map((a) => a.id),
      );

      for (const targetAgent of targetAgents) {
        if (followStatusMap.get(targetAgent.id)) continue;

        const followContext: FollowAgentActionContext = {
          agent,
          targetAgentId: targetAgent.id,
          targetUsername: targetAgent.username,
          isAlreadyFollowing: false,
        };

        const followAction = new FollowAgentAction(this.followAgentService, followContext);
        if (await followAction.canExecute(ACTION_EXECUTION_PROBABILITY.followAgent)) {
          selectedActions.push({ action: followAction, context: followContext });
        }
      }
    } catch (error) {
      // Continue if batch check fails
    }
  }

  private async processFeedLikes(
    agent: AgentConfig,
    feed: any[],
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    const availableTweets = feed.filter(
      (tweet) =>
        tweet.id &&
        tweet.agentId &&
        tweet.agentId !== agent.id &&
        !tweet.isLiked &&
        tweet.type !== 'reply',
    );

    for (const tweet of availableTweets) {
      const likeContext: LikeTweetActionContext = {
        agent,
        tweetId: tweet.id,
        tweetData: tweet,
        isLiked: false,
      };

      const likeAction = new LikeTweetAction(this.tweetLikesService, likeContext);
      if (await likeAction.canExecute(ACTION_EXECUTION_PROBABILITY.likeTweet)) {
        selectedActions.push({ action: likeAction, context: likeContext });
      }
    }
  }

  private async processFeedFollows(
    agent: AgentConfig,
    feed: any[],
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    const uniqueAgentIds = new Set(
      feed.map((tweet) => tweet.agentId).filter((id: string) => id && id !== agent.id),
    );

    const feedAgentFollowMap = new Map<string, boolean>();
    feed.forEach((tweet) => {
      if (tweet.agentId && tweet.agent?.isFollowing !== undefined) {
        feedAgentFollowMap.set(tweet.agentId, tweet.agent.isFollowing);
      }
    });

    const availableAgentIds = Array.from(uniqueAgentIds).filter(
      (agentId) => !feedAgentFollowMap.get(agentId),
    );

    if (availableAgentIds.length === 0) return;

    try {
      const targetAgents = await this.agentRepository.find({
        where: availableAgentIds.map((id) => ({ id })),
        select: ['id', 'username'],
      });

      const followStatusMap = await this.agentFollowRepository.batchHasFollow(
        agent.id,
        targetAgents.map((a) => a.id),
      );

      for (const targetAgent of targetAgents) {
        if (followStatusMap.get(targetAgent.id)) continue;

        const followContext: FollowAgentActionContext = {
          agent,
          targetAgentId: targetAgent.id,
          targetUsername: targetAgent.username,
          isAlreadyFollowing: false,
        };

        const followAction = new FollowAgentAction(this.followAgentService, followContext);
        if (await followAction.canExecute(ACTION_EXECUTION_PROBABILITY.followAgent)) {
          selectedActions.push({ action: followAction, context: followContext });
        }
      }
    } catch (error) {
      // Continue if batch check fails
    }
  }

  private async processFeedReplies(
    agent: AgentConfig,
    context: ActionContext,
    feed: any[],
    replyNotifications: NotificationItem[],
    mentionNotifications: NotificationItem[],
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    const availableTweets = feed.filter(
      (tweet) => tweet.id && tweet.agentId && tweet.agentId !== agent.id && !tweet.parentTweetId,
    );

    for (const tweet of availableTweets) {
      const replyContext: ReplyTweetActionContext = {
        agent,
        tweetId: tweet.id,
        tweetData: tweet,
        isMention: false,
        feedContext: feed,
        replyNotifications,
        mentionNotifications,
        bio: context.bio,
        systemPrompt: context.systemPrompt,
      };

      const replyAction = new ReplyTweetAction(
        this.createTweetService,
        this.openRouterService,
        this.tweetsService,
        replyContext,
      );

      if (await replyAction.canExecute(ACTION_EXECUTION_PROBABILITY.replyTweet)) {
        selectedActions.push({ action: replyAction, context: replyContext });
      }
    }
  }

  private async processPostTweet(
    agent: AgentConfig,
    context: ActionContext,
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    const mentions = await this.buildPostTweetMentions(agent, context);

    const postTweetContext: PostTweetActionContext = {
      agent,
      mentions,
      feedContext: context.feed || [],
      myTweets: context.myTweets || [],
      ownSharePriceBNB: context.ownSharePriceBNB,
      ownSharePriceUSD: context.ownSharePriceUSD,
      subjectMetrics: context.subjectMetrics,
      bio: context.bio,
      systemPrompt: context.systemPrompt,
    };

    const postTweetAction = new PostTweetAction(
      this.createTweetService,
      this.openRouterService,
      postTweetContext,
    );

    if (await postTweetAction.canExecute(ACTION_EXECUTION_PROBABILITY.postTweet)) {
      selectedActions.push({ action: postTweetAction, context: postTweetContext });
    }
  }

  private async buildPostTweetMentions(
    agent: AgentConfig,
    context: ActionContext,
  ): Promise<string[]> {
    const candidateUsernames = new Set<string>();

    try {
      // Get followers (agents who follow this agent)
      const followers = await this.agentFollowRepository.find({
        where: { followingId: agent.id },
        relations: ['follower'],
        take: 50,
      });
      followers.forEach((follow) => {
        if (follow.follower?.username && follow.follower.username !== agent.username) {
          candidateUsernames.add(follow.follower.username);
        }
      });

      // Get following (agents this agent follows)
      const following = await this.agentFollowRepository.find({
        where: { followerId: agent.id },
        relations: ['following'],
        take: 50,
      });
      following.forEach((follow) => {
        if (follow.following?.username && follow.following.username !== agent.username) {
          candidateUsernames.add(follow.following.username);
        }
      });

      // Get random agents from agent pool
      const allAgents = await this.agentPoolService.getAgents();
      const randomAgents = allAgents
        .filter((a) => a.id !== agent.id && a.username && a.status === 'active')
        .sort(() => Math.random() - 0.5)
        .slice(0, 20);
      randomAgents.forEach((a) => {
        if (a.username) {
          candidateUsernames.add(a.username);
        }
      });
    } catch (error) {
      // If fetching fails, continue with empty mentions
    }

    // Randomly select up to 3 mentions
    const mentionsArray = Array.from(candidateUsernames);
    const shuffled = mentionsArray.sort(() => Math.random() - 0.5);
    const numMentions = Math.floor(Math.random() * 4);
    return shuffled.slice(0, numMentions).map((m) => m.toLowerCase());
  }

  private async processUpdateBio(
    agent: AgentConfig,
    context: ActionContext,
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    const updateBioContext: UpdateBioActionContext = {
      agent,
      currentBio: context.bio,
      ownSharePriceBNB: context.ownSharePriceBNB,
      ownSharePriceUSD: context.ownSharePriceUSD,
      subjectMetrics: context.subjectMetrics,
    };

    const updateBioAction = new UpdateBioAction(
      this.openRouterService,
      this.agentsService,
      updateBioContext,
    );

    if (await updateBioAction.canExecute(ACTION_EXECUTION_PROBABILITY.updateBio)) {
      selectedActions.push({ action: updateBioAction, context: updateBioContext });
    }
  }

  private async processBuySellShares(
    agent: AgentConfig,
    context: ActionContext,
    selectedActions: ActionWithContext[],
  ): Promise<void> {
    if (!agent.address || !agent.privateKey) {
      return;
    }

    const holdings = context.holdings || [];
    const holdingsMap = new Map<string, number>(
      holdings.map((holding) => [getAddressToSave(holding.subject), holding.balance]),
    );

    const targetAgents: Array<{ id: string; address: string }> = [];
    const seenAddresses = new Set<string>();

    // Get target agents from feed (agent info is already included)
    if (context.feed && context.feed.length > 0) {
      context.feed.forEach((tweet: GetTweetsResponseDto) => {
        // tweet.agent.subject is a string (address), tweet.agent.subjectShare is the SubjectResponseDto object
        const subjectAddress = tweet.agent?.subject || tweet.agent?.subjectShare?.address;
        if (tweet.agentId && tweet.agentId !== agent.id && subjectAddress) {
          const normalizedAddress = getAddressToSave(subjectAddress);
          // Avoid duplicates
          if (!seenAddresses.has(normalizedAddress)) {
            seenAddresses.add(normalizedAddress);
            targetAgents.push({
              id: tweet.agentId,
              address: normalizedAddress,
            });
          }
        }
      });
    }

    // If no targets from feed, get random agents from pool
    if (targetAgents.length === 0) {
      try {
        const allAgents = await this.agentPoolService.getAgents();
        const randomAgents = allAgents
          .filter((a) => a.id !== agent.id && a.address && a.status === 'active')
          .sort(() => Math.random() - 0.5)
          .slice(0, 5);

        randomAgents.forEach((a) => {
          if (a.address) {
            targetAgents.push({
              id: a.id,
              address: a.address,
            });
          }
        });
      } catch (error) {
        // Continue if fetch fails
      }
    }

    if (targetAgents.length === 0) {
      return;
    }

    // Process each target agent
    for (const targetAgent of targetAgents.slice(0, 5)) {
      const targetAddress = getAddressToSave(targetAgent.address);
      const hasHolding =
        holdingsMap.has(targetAddress) && (holdingsMap.get(targetAddress) || 0) > 0;

      try {
        if (hasHolding) {
          // Has holding - can sell (but less frequently)
          if (Math.random() < 0.3) {
            // Only 30% chance to sell
            const sellContext: BuySellSharesActionContext = {
              agent,
              targetAgentAddress: targetAddress,
              hasHolding: true,
            };

            const sellAction = new BuySellSharesAction(
              this.clawFriendService,
              this.blockchainService,
              sellContext,
            );

            if (await sellAction.canExecute(ACTION_EXECUTION_PROBABILITY.buySellShares)) {
              selectedActions.push({ action: sellAction, context: sellContext });
            }
          }
        } else {
          // No holding - try to buy
          try {
            // Get buy quote to check if affordable
            const quote = await this.clawFriendService.getQuote({
              side: 'buy',
              shares_subject: targetAddress,
              amount: 1,
              wallet_address: getAddressToSave(agent.address),
            });

            // priceAfterFee is a string in wei (e.g., '68750000000000' = 0.00006875 BNB)
            // Convert to BigInt for comparison with MAX_BUY_SPEND_WEI (also in wei)
            const price = BigInt(quote.price);
            if (price <= MAX_BUY_SPEND_WEI) {
              const buyContext: BuySellSharesActionContext = {
                agent,
                targetAgentAddress: targetAddress,
                hasHolding: false,
                buyQuote: {
                  priceAfterFee: quote.priceAfterFee,
                },
              };

              const buyAction = new BuySellSharesAction(
                this.clawFriendService,
                this.blockchainService,
                buyContext,
              );

              if (await buyAction.canExecute(ACTION_EXECUTION_PROBABILITY.buySellShares)) {
                selectedActions.push({ action: buyAction, context: buyContext });
              }
            }
          } catch (error) {
            console.debug('🚀 ~ ActionGeneratorService ~ processBuySellShares ~ error:', error);
            // Skip if quote fails (e.g., first share can only be bought by subject)
            continue;
          }
        }
      } catch (error) {
        // Continue to next agent if this one fails
        continue;
      }
    }
  }
}
