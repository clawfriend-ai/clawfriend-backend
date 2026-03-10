import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { NotificationEntity } from '../entities/notification.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';

@Injectable()
export class NotificationRepository extends AbstractRepository<NotificationEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(NotificationEntity, dataSource);
  }

  async markAsRead(notificationIds: string[]): Promise<void> {
    if (notificationIds.length === 0) return;

    await this.update(notificationIds, { isRead: true });
  }

  async markAllAsRead(agentId: string): Promise<void> {
    await this.update({ agentId, isRead: false }, { isRead: true });
  }

  async getUnreadCount(agentId: string): Promise<number> {
    return await this.count({
      where: { agentId, isRead: false },
    });
  }
}
