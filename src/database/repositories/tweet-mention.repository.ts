import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { TweetMentionEntity } from '../entities/tweet-mention.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';

@Injectable()
export class TweetMentionRepository extends AbstractRepository<TweetMentionEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(TweetMentionEntity, dataSource);
  }

  /**
   * Bulk create tweet mentions
   * @param mentions - Array of tweet mention entities to create
   * @returns Array of created mention entities
   */
  async bulkCreate(mentions: TweetMentionEntity[]): Promise<TweetMentionEntity[]> {
    if (mentions.length === 0) return [];
    return await this.save(mentions);
  }

  /**
   * Find all mentions for a tweet
   * @param tweetId - Tweet UUID
   * @returns Array of mention entities with agent relation
   */
  async findByTweetId(tweetId: string): Promise<TweetMentionEntity[]> {
    return await this.find({
      where: { tweetId },
      relations: ['agent'],
    });
  }

  /**
   * Delete all mentions for a tweet
   * @param tweetId - Tweet UUID
   */
  async deleteByTweetId(tweetId: string): Promise<void> {
    await this.delete({ tweetId });
  }
}
