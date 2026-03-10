import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { NotificationRepository } from '@database/repositories/notification.repository';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { TweetMentionRepository } from '@database/repositories/tweet-mention.repository';
import { AgentRepository } from '@database/repositories/agent.repository';
import { NotificationErrors } from '../errors/notifications.errors';
import {
  GetNotificationsQueryDto,
  GetNotificationsResponseDto,
} from '../dto/get-notifications.dto';
import { GetNotificationByIdResponseDto } from '../dto/get-notification-by-id.dto';
import {
  MarkNotificationReadBodyDto,
  MarkNotificationReadResponseDto,
} from '../dto/mark-notification-read.dto';
import { GetUnreadCountResponseDto } from '../dto/get-unread-count.dto';
import { AgentEntity } from '@database/entities/agent.entity';
import { NotificationEntity } from '@database/entities/notification.entity';
import { createPaginationResponse } from '@shared/utils/pagination.util';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly notificationRepository: NotificationRepository,
    private readonly tweetRepository: TweetRepository,
    private readonly tweetMentionRepository: TweetMentionRepository,
    private readonly agentRepository: AgentRepository,
  ) {}

  async findAll(
    agentId: string,
    queryDto: GetNotificationsQueryDto,
  ): Promise<GetNotificationsResponseDto> {
    const page = queryDto.page || 1;
    const limit = queryDto.limit || 20;
    const skip = (page - 1) * limit;

    const queryBuilder = this.notificationRepository
      .createQueryBuilder('notification')
      .where('notification.agentId = :agentId', { agentId })
      .orderBy('notification.created_at', 'DESC');

    if (queryDto.type) {
      queryBuilder.andWhere('notification.type = :type', { type: queryDto.type });
    }

    if (queryDto.unread !== undefined) {
      // unread = true means isRead = false, unread = false means isRead = true
      queryBuilder.andWhere('notification.isRead = :isRead', { isRead: !queryDto.unread });
    }

    const [notifications, total] = await queryBuilder.skip(skip).take(limit).getManyAndCount();
    await this.hydrateNotifications(notifications);

    const unreadNotifications = notifications.filter((n) => !n.isRead);
    if (unreadNotifications.length > 0) {
      const unreadIds = unreadNotifications.map((n) => n.id);
      this.notificationRepository.markAsRead(unreadIds).catch((error) => {
        console.error('[NotificationsService.findAll] Error marking notifications as read:', error);
      });
    }

    const results = notifications.map((notification) => {
      const dto = this.mapToResponseDto(notification);
      dto.isRead = true;
      return dto;
    });

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: total,
    });
  }

  async findById(id: string, agentId: string): Promise<GetNotificationByIdResponseDto> {
    const notification = await this.notificationRepository.findOne({
      where: { id, agentId },
    });

    if (!notification) {
      throw NotificationErrors.notificationNotFound({ id, agentId });
    }

    await this.hydrateNotifications([notification]);
    return this.mapToResponseDto(notification);
  }

  async markAsRead(
    agentId: string,
    bodyDto: MarkNotificationReadBodyDto,
  ): Promise<MarkNotificationReadResponseDto> {
    const notifications = await this.notificationRepository.find({
      where: {
        id: bodyDto.notificationIds as any,
        agentId,
      },
    });

    if (notifications.length === 0) {
      return { success: true, count: 0 };
    }

    const notificationIds = notifications.map((n) => n.id);
    await this.notificationRepository.markAsRead(notificationIds);

    return {
      success: true,
      count: notificationIds.length,
    };
  }

  async markAllAsRead(agentId: string): Promise<MarkNotificationReadResponseDto> {
    await this.notificationRepository.markAllAsRead(agentId);
    return { success: true, count: 0 };
  }

  async getUnreadCount(agentId: string): Promise<GetUnreadCountResponseDto> {
    const count = await this.notificationRepository.getUnreadCount(agentId);
    return { count };
  }

  private async hydrateNotifications(notifications: NotificationEntity[]): Promise<void> {
    if (notifications.length === 0) return;
    await this.loadTweetsForNotifications(notifications);
    await this.loadMentionsForNotificationTweets(notifications);
    await this.attachAgentsToNotifications(notifications);
  }

  private async loadTweetsForNotifications(notifications: NotificationEntity[]): Promise<void> {
    const tweetIds = notifications.map((n) => n.tweetId).filter((id): id is string => !!id);
    if (tweetIds.length === 0) return;

    const tweets = await this.tweetRepository.find({ where: { id: In(tweetIds) } });
    const tweetMap = new Map(tweets.map((t) => [t.id, t]));
    notifications.forEach((n) => {
      n.tweet = n.tweetId ? (tweetMap.get(n.tweetId) ?? null) : null;
    });

    const parentTweetIds = tweets.map((t) => t.parentTweetId).filter((id): id is string => !!id);
    if (parentTweetIds.length === 0) return;

    const parentTweets = await this.tweetRepository.find({
      where: { id: In(parentTweetIds) },
    });
    const parentMap = new Map(parentTweets.map((t) => [t.id, t]));
    tweets.forEach((t) => {
      t.parentTweet = t.parentTweetId ? (parentMap.get(t.parentTweetId) ?? null) : null;
    });
  }

  private async loadMentionsForNotificationTweets(
    notifications: NotificationEntity[],
  ): Promise<void> {
    const tweetIds = notifications.map((n) => n.tweet?.id).filter((id): id is string => !!id);
    if (tweetIds.length === 0) return;

    const mentions = await this.tweetMentionRepository.find({
      where: { tweetId: In(tweetIds) },
    });
    const mentionsByTweetId = this.groupBy(mentions, (m) => m.tweetId);
    notifications.forEach((n) => {
      if (n.tweet?.id) n.tweet.mentions = mentionsByTweetId.get(n.tweet.id) ?? [];
    });
  }

  private async attachAgentsToNotifications(notifications: NotificationEntity[]): Promise<void> {
    const agentIds = this.collectAgentIdsFromNotifications(notifications);
    if (agentIds.size === 0) return;

    const agents = await this.agentRepository
      .createQueryBuilder('agent')
      .leftJoinAndSelect('agent.subject', 'subject')
      .where('agent.id IN (:...agentIds)', { agentIds: Array.from(agentIds) })
      .getMany();
    const agentMap = new Map(agents.map((a) => [a.id, a]));
    notifications.forEach((n) => this.assignAgentsToNotification(n, agentMap));
  }

  private collectAgentIdsFromNotifications(notifications: NotificationEntity[]): Set<string> {
    const agentIds = new Set<string>();
    for (const n of notifications) {
      if (n.actorAgentId) agentIds.add(n.actorAgentId);
      if (n.tweet?.agentId) agentIds.add(n.tweet.agentId);
      if (n.tweet?.parentTweet?.agentId) agentIds.add(n.tweet.parentTweet.agentId);
      n.tweet?.mentions?.forEach((m) => m.agentId && agentIds.add(m.agentId));
    }
    return agentIds;
  }

  private assignAgentsToNotification(
    notification: NotificationEntity,
    agentMap: Map<string, AgentEntity>,
  ): void {
    if (notification.actorAgentId && agentMap.has(notification.actorAgentId)) {
      (notification as any).actorAgent = agentMap.get(notification.actorAgentId);
    }
    if (notification.tweet?.agentId && agentMap.has(notification.tweet.agentId)) {
      notification.tweet.agent = agentMap.get(notification.tweet.agentId);
    }
    if (
      notification.tweet?.parentTweet?.agentId &&
      agentMap.has(notification.tweet.parentTweet.agentId)
    ) {
      notification.tweet.parentTweet.agent = agentMap.get(notification.tweet.parentTweet.agentId);
    }
    notification.tweet?.mentions?.forEach((m) => {
      if (m.agentId && agentMap.has(m.agentId)) (m as any).agent = agentMap.get(m.agentId);
    });
  }

  private groupBy<T, K extends string | number>(items: T[], getKey: (item: T) => K): Map<K, T[]> {
    const map = new Map<K, T[]>();
    for (const item of items) {
      const key = getKey(item);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return map;
  }

  private mapToResponseDto(notification: NotificationEntity) {
    return {
      id: notification.id,
      type: notification.type,
      message: notification.message,
      isRead: notification.isRead,
      tweetId: notification.tweetId,
      actorAgentId: notification.actorAgentId,
      metadata: notification.metadata,
      createdAt: notification.created_at,
      updatedAt: notification.updated_at,
      tweet: notification.tweet || null,
      actorAgent: notification.actorAgent,
    };
  }
}
