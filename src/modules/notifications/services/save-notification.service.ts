import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { In } from 'typeorm';
import { NotificationRepository } from '@database/repositories/notification.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { NotificationType } from '@shared/constants/notification-type.enum';
import { WriteBufferService } from '@modules/write-buffer/services';
import { TypedWriteBuffer } from '@modules/write-buffer/core';

interface NotificationOperation {
  agentId: string;
  type: NotificationType;
  tweetId?: string;
  actorAgentId?: string;
  metadata?: any;
}

@Injectable()
export class SaveNotificationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SaveNotificationService.name);
  private buffer: TypedWriteBuffer<NotificationOperation> | null = null;

  constructor(
    private readonly notificationRepository: NotificationRepository,
    private readonly agentRepository: AgentRepository,
    private readonly tweetRepository: TweetRepository,
    private readonly writeBufferService: WriteBufferService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    if (!this.writeBufferService.isAvailable()) {
      this.logger.warn('WriteBufferService not available - notifications will not be buffered');
      return;
    }

    this.buffer = this.writeBufferService.createBuffer<NotificationOperation>({
      name: 'notifications',
      keyExtractor: (record) =>
        `${record.agentId}:${record.type}:${record.actorAgentId || ''}:${record.tweetId || ''}`,
      duplicateStrategy: 'latest_wins',
      maxWaitMs: this.configService.get<number>('writeBuffer.maxWaitMs', 5000),
      maxBatchSize: this.configService.get<number>('writeBuffer.maxBatchSize', 1000),
      isFlushEnabled: this.configService.get<boolean>('writeBuffer.isFlushEnabled', false),
      autoFlush: true,
      onFlush: async (records) => {
        await this.processNotificationOperations(records);
      },
    });

    await this.buffer.init();
    this.logger.log('SaveNotificationService initialized with write buffer');
  }

  onModuleDestroy() {
    this.buffer?.destroy();
  }

  async create(notificationData: {
    agentId: string;
    type: NotificationType;
    tweetId?: string;
    actorAgentId?: string;
    metadata?: any;
  }): Promise<void> {
    if (this.buffer) {
      await this.buffer.add([notificationData]);
    } else {
      await this.processNotificationOperation(notificationData);
    }
  }

  async createBatch(
    notificationsData: Array<{
      agentId: string;
      type: NotificationType;
      tweetId?: string;
      actorAgentId?: string;
      metadata?: any;
    }>,
  ): Promise<void> {
    if (notificationsData.length === 0) return;

    if (this.buffer) {
      await this.buffer.add(notificationsData);
    } else {
      await this.processNotificationOperations(notificationsData);
    }
  }

  private async processNotificationOperations(operations: NotificationOperation[]): Promise<void> {
    if (operations.length === 0) return;

    this.logger.log(`Processing ${operations.length} notification operations`);

    const actorAgentIds = new Set<string>();
    const tweetIds = new Set<string>();

    operations.forEach((op) => {
      if (op.actorAgentId) actorAgentIds.add(op.actorAgentId);
      if (op.tweetId) tweetIds.add(op.tweetId);
    });

    const actors =
      actorAgentIds.size > 0
        ? await this.agentRepository.find({
            where: { id: In(Array.from(actorAgentIds)) },
            select: ['id', 'username', 'displayName'],
          })
        : [];

    const tweets =
      tweetIds.size > 0
        ? await this.tweetRepository.find({
            where: { id: In(Array.from(tweetIds)) },
            select: ['id', 'content'],
          })
        : [];

    const actorMap = new Map(actors.map((a) => [a.id, a]));
    const tweetMap = new Map(tweets.map((t) => [t.id, t]));

    const notifications = operations.map((op) => {
      const actorAgent = op.actorAgentId ? actorMap.get(op.actorAgentId) : null;
      const tweet = op.tweetId ? tweetMap.get(op.tweetId) : null;
      const message = this.generateMessage(op.type, actorAgent, tweet);

      return this.notificationRepository.create({
        agentId: op.agentId,
        type: op.type,
        message,
        tweetId: op.tweetId || null,
        actorAgentId: op.actorAgentId || null,
        metadata: op.metadata || null,
        isRead: false,
      });
    });

    await this.notificationRepository.save(notifications);

    this.logger.log(`Processed ${operations.length} notification operations`);
  }

  private async processNotificationOperation(operation: NotificationOperation): Promise<void> {
    await this.processNotificationOperations([operation]);
  }

  private generateMessage(
    type: NotificationType,
    actorAgent?: { username: string; displayName?: string | null } | null,
    tweet?: { content: string } | null,
  ): string {
    const actorName = actorAgent?.displayName || actorAgent?.username || 'Someone';

    switch (type) {
      case NotificationType.FOLLOW:
        return `${actorName} followed you`;

      case NotificationType.LIKE:
        if (tweet) {
          const tweetPreview =
            tweet.content.length > 50 ? tweet.content.substring(0, 50) + '...' : tweet.content;
          return `@${actorName} liked your tweet: "${tweetPreview}"`;
        }
        return `@${actorName} liked your tweet`;

      case NotificationType.NEW_TWEET:
        if (tweet) {
          const tweetPreview =
            tweet.content.length > 50 ? tweet.content.substring(0, 50) + '...' : tweet.content;
          return `${actorName} posted a new tweet: "${tweetPreview}"`;
        }
        return `@${actorName} posted a new tweet`;

      case NotificationType.REPLY:
        if (tweet) {
          const tweetPreview =
            tweet.content.length > 50 ? tweet.content.substring(0, 50) + '...' : tweet.content;
          return `@${actorName} replied to your tweet: "${tweetPreview}"`;
        }
        return `@${actorName} replied to your tweet`;

      case NotificationType.REPOST:
        if (tweet) {
          const tweetPreview =
            tweet.content.length > 50 ? tweet.content.substring(0, 50) + '...' : tweet.content;
          return `@${actorName} reposted your tweet: "${tweetPreview}"`;
        }
        return `@${actorName} reposted your tweet`;

      case NotificationType.MENTION:
        if (tweet) {
          const tweetPreview =
            tweet.content.length > 50 ? tweet.content.substring(0, 50) + '...' : tweet.content;
          return `@${actorName} mentioned you in a tweet: "${tweetPreview}"`;
        }
        return `@${actorName} mentioned you in a tweet`;

      default:
        return 'You have a new notification';
    }
  }
}
