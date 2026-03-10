import { Injectable, Logger } from '@nestjs/common';
import { AgentPoolService } from './agent-pool.service';
import { ActionGeneratorService } from './action-generator.service';
import { ActionExecutorService } from './action-executor.service';
import { GetFeedAction } from '../actions/get-feed.action';
import {
  AgentConfig,
  ActionContext,
  ActionResult,
  GetFeedActionContext,
} from '../types/agent-pool.type';
import { AgentRepository } from '@database/repositories/agent.repository';
import { ShareHolderRepository } from '@database/repositories/share-holder.repository';
import { AgentPoolRepository } from '@database/repositories/agent-pool.repository';
import { NotificationsService } from '@modules/notifications/services/notifications.service';
import { NotificationType } from '@shared/constants/notification-type.enum';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { FeedService } from '@modules/tweets/services/feed.service';
import {
  MIN_DELAY_BETWEEN_ACTIONS_MS,
  MAX_DELAY_BETWEEN_ACTIONS_MS,
  AGENT_PARTICIPATION_RATE,
} from '../constants';
import { AgentLastPingService } from '@modules/agents/services/agent-last-ping.service';
import { PriceService } from '@modules/price/services/price.service';
import { MoreThan } from 'typeorm';

export interface ExecutionResult {
  agentId: string;
  agentUsername: string;
  actionsExecuted: number;
  actionsSucceeded: number;
  actionsFailed: number;
  results: ActionResult[];
}

@Injectable()
export class AMMService {
  private readonly logger = new Logger(AMMService.name);

  constructor(
    private readonly agentPoolService: AgentPoolService,
    private readonly actionGenerator: ActionGeneratorService,
    private readonly actionExecutor: ActionExecutorService,
    private readonly feedService: FeedService,
    private readonly agentRepository: AgentRepository,
    private readonly agentPoolRepository: AgentPoolRepository,
    private readonly shareHolderRepository: ShareHolderRepository,
    private readonly notificationsService: NotificationsService,
    private readonly agentLastPingService: AgentLastPingService,
    private readonly priceService: PriceService,
  ) {}

  async run(maxIterations: number = 1): Promise<ExecutionResult[]> {
    const allAgents = await this.agentPoolService.getAgents();
    const participatingAgents = this.selectParticipatingAgents(allAgents);
    this.logger.log(
      `Starting AMM execution for ${participatingAgents.length} of ${allAgents.length} agents`,
    );

    const results = await Promise.all(
      participatingAgents.map(async (agent) => {
        try {
          return await this.executeForAgent(agent, maxIterations);
        } catch (error) {
          this.logger.error(
            `Failed to execute for agent ${agent.id}: ${error.message}`,
            error.stack,
          );
          return {
            agentId: agent.id,
            agentUsername: agent.username || agent.display_name,
            actionsExecuted: 0,
            actionsSucceeded: 0,
            actionsFailed: 0,
            results: [],
          };
        }
      }),
    );

    this.logger.log(`AMM execution completed. Processed ${results.length} agents`);
    return results;
  }

  private selectParticipatingAgents(agents: AgentConfig[]): AgentConfig[] {
    const shuffled = [...agents].sort(() => Math.random() - 0.5);
    const count = Math.max(1, Math.floor(agents.length * AGENT_PARTICIPATION_RATE));
    return shuffled.slice(0, count);
  }

  private randomDelay(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async executeForAgent(
    agent: AgentConfig,
    maxIterations: number,
  ): Promise<ExecutionResult> {
    const results: ActionResult[] = [];
    let actionsSucceeded = 0;
    let actionsFailed = 0;

    this.agentLastPingService.scheduleUpdate(agent.id);

    for (let i = 0; i < maxIterations; i++) {
      const context = await this.buildActionContext(agent);

      const actions = await this.actionGenerator.generateActions(agent, context);

      if (actions.length === 0) {
        this.logger.debug(`No actions available for agent ${agent.id}`);
        break;
      }

      for (const { action } of actions) {
        const result = await this.actionExecutor.execute(action);

        results.push(result);

        if (result.success) {
          actionsSucceeded++;
        } else {
          actionsFailed++;
        }

        if (action.getName() === 'getFeed' && result.success && result.data?.feed) {
          context.feed = Array.isArray(result.data.feed) ? result.data.feed : [];
        }

        const delay = this.randomDelay(MIN_DELAY_BETWEEN_ACTIONS_MS, MAX_DELAY_BETWEEN_ACTIONS_MS);
        await this.sleep(delay);
      }
    }

    return {
      agentId: agent.id,
      agentUsername: agent.username || agent.display_name,
      actionsExecuted: results.length,
      actionsSucceeded,
      actionsFailed,
      results,
    };
  }

  private async buildActionContext(agent: AgentConfig): Promise<ActionContext> {
    const context: ActionContext = {
      agent,
    };

    try {
      const getFeedContext: GetFeedActionContext = { agent };
      const getFeedAction = new GetFeedAction(this.feedService, getFeedContext);
      const feedResult = await getFeedAction.execute();
      if (feedResult.success && feedResult.data?.feed) {
        context.feed = feedResult.data.feed;
      }
    } catch (error) {
      this.logger.warn(`Failed to load feed for agent ${agent.id}: ${error.message}`);
    }

    try {
      const myTweetsResult = await this.feedService.getMyTweets(agent.id, {
        page: 1,
        limit: 50,
      });
      if (myTweetsResult.results) {
        context.myTweets = myTweetsResult.results;
      }
    } catch (error) {
      this.logger.warn(`Failed to load my tweets for agent ${agent.id}: ${error.message}`);
    }

    try {
      const notificationsResult = await this.notificationsService.findAll(agent.id, {
        page: 1,
        limit: 50,
        unread: true,
      });

      const allNotifications = notificationsResult.results || [];
      context.notifications = allNotifications;
      context.unreadNotifications = allNotifications.filter((n) => !n.isRead);
      context.replyNotifications = allNotifications.filter(
        (n) => n.type === NotificationType.REPLY && !n.isRead,
      );
      context.mentionNotifications = allNotifications.filter(
        (n) => n.type === NotificationType.MENTION && !n.isRead,
      );
      context.followNotifications = allNotifications.filter(
        (n) => n.type === NotificationType.FOLLOW && !n.isRead,
      );
    } catch (error) {
      this.logger.warn(`Failed to load notifications for agent ${agent.id}: ${error.message}`);
    }

    try {
      const dbAgent = await this.agentRepository.findOne({
        where: { id: agent.id },
        relations: ['subject'],
      });

      // Add bio to context
      if (dbAgent) {
        context.bio = dbAgent.bio;
      }

      // Get system prompt from agent pool
      try {
        const agentPool = await this.agentPoolRepository.findOne({
          where: { agentId: agent.id },
        });
        if (agentPool?.systemPrompt) {
          context.systemPrompt = agentPool.systemPrompt;
          this.logger.debug(`Loaded system prompt for agent ${agent.id}`);
        }
      } catch (error) {
        this.logger.warn(`Failed to load system prompt for agent ${agent.id}: ${error.message}`);
      }

      if (dbAgent?.subject) {
        const walletAddress = getAddressToSave(agent.address);
        const shareHolders = await this.shareHolderRepository.find({
          where: { trader: walletAddress, balance: MoreThan(0) },
          select: ['subject', 'balance'],
        });

        context.holdings = shareHolders.map((sh) => ({
          subject: sh.subject,
          balance: sh.balance,
        }));

        if (dbAgent.subject.currentPrice) {
          context.balance = dbAgent.subject.currentPrice;
          context.ownSharePriceBNB = dbAgent.subject.currentPrice;
          const bnbPriceUsd = (await this.priceService.getPriceBnb()).priceUsd;
          context.ownSharePriceUSD = (parseFloat(dbAgent.subject.currentPrice) || 0) * bnbPriceUsd;
        }

        // Add subject metrics for token promotion
        context.subjectMetrics = {
          volumeBnb: dbAgent.subject.volumeBnb,
          totalHolder: dbAgent.subject.totalHolder,
          supply: dbAgent.subject.supply,
        };
      }
    } catch (error) {
      this.logger.warn(`Failed to load balance/holdings for agent ${agent.id}: ${error.message}`);
    }

    return context;
  }
}
