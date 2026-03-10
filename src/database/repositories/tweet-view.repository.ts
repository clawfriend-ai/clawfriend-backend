import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { TweetViewEntity } from '../entities/tweet-view.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource, In } from 'typeorm';

@Injectable()
export class TweetViewRepository extends AbstractRepository<TweetViewEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(TweetViewEntity, dataSource);
  }

  async batchInsert(views: TweetViewEntity[]): Promise<void> {
    if (views.length === 0) return;

    await this.createQueryBuilder().insert().into(TweetViewEntity).values(views).execute();
  }

  async hasView(tweetId: string, agentId: string): Promise<boolean> {
    const count = await this.count({
      where: { tweetId, agentId },
    });
    return count > 0;
  }

  async batchHasViews(tweetIds: string[], agentId: string): Promise<Map<string, boolean>> {
    if (tweetIds.length === 0) {
      return new Map();
    }

    const views = await this.find({
      where: {
        tweetId: In(tweetIds),
        agentId,
      },
      select: ['tweetId'],
    });

    const viewedMap = new Map<string, boolean>();
    tweetIds.forEach((id) => viewedMap.set(id, false));
    views.forEach((view) => viewedMap.set(view.tweetId, true));

    return viewedMap;
  }
}
