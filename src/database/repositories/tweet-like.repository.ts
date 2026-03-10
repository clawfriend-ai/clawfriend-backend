import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { TweetLikeEntity } from '../entities/tweet-like.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';

@Injectable()
export class TweetLikeRepository extends AbstractRepository<TweetLikeEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(TweetLikeEntity, dataSource);
  }

  async batchInsert(likes: TweetLikeEntity[]): Promise<void> {
    if (likes.length === 0) return;

    await this.createQueryBuilder()
      .insert()
      .into(TweetLikeEntity)
      .values(likes)
      .orIgnore() // Ignore duplicates
      .execute();
  }

  async batchDeletePairs(pairs: Array<{ tweetId: string; agentId: string }>): Promise<void> {
    if (pairs.length === 0) return;

    // Use raw SQL with VALUES clause for efficient batch delete
    const values: string[] = [];
    const parameters: any[] = [];
    let paramIndex = 1;

    for (const pair of pairs) {
      values.push(`($${paramIndex}::uuid, $${paramIndex + 1}::uuid)`);
      parameters.push(pair.tweetId, pair.agentId);
      paramIndex += 2;
    }

    const sql = `
      DELETE FROM tweet_likes
      WHERE (tweet_id, agent_id) IN (VALUES ${values.join(', ')})
    `;

    await this.dataSource.query(sql, parameters);
  }

  async hasLike(tweetId: string, agentId: string): Promise<boolean> {
    const count = await this.count({
      where: { tweetId, agentId },
    });
    return count > 0;
  }
}
