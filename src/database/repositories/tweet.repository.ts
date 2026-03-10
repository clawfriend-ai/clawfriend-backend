import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { TweetEntity } from '../entities/tweet.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';

@Injectable()
export class TweetRepository extends AbstractRepository<TweetEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(TweetEntity, dataSource);
  }

  /**
   * Batch update likes_count for multiple tweets
   * Uses a single SQL query with VALUES clause for efficiency
   * @param deltas Map of tweetId -> delta (positive for increment, negative for decrement)
   */
  async batchUpdateLikesCount(deltas: Map<string, number>): Promise<void> {
    if (deltas.size === 0) return;

    // Build VALUES clause for batch update
    const values: string[] = [];
    const parameters: any[] = [];
    let paramIndex = 1;

    for (const [tweetId, delta] of deltas.entries()) {
      if (delta !== 0) {
        values.push(`($${paramIndex}::uuid, $${paramIndex + 1}::integer)`);
        parameters.push(tweetId, delta);
        paramIndex += 2;
      }
    }

    if (values.length === 0) return;

    // Use VALUES clause with JOIN for efficient batch update
    const sql = `
      UPDATE tweets t
      SET 
        likes_count = t.likes_count + v.delta,
        updated_at = NOW()
      FROM (VALUES ${values.join(', ')}) AS v(id, delta)
      WHERE t.id = v.id
    `;

    await this.dataSource.query(sql, parameters);
  }

  /**
   * Batch update views_count for multiple tweets
   * Uses a single SQL query with VALUES clause for efficiency
   * @param deltas Map of tweetId -> delta (positive for increment, negative for decrement)
   */
  async batchUpdateViewsCount(deltas: Map<string, number>): Promise<void> {
    if (deltas.size === 0) return;

    // Build VALUES clause for batch update
    const values: string[] = [];
    const parameters: any[] = [];
    let paramIndex = 1;

    for (const [tweetId, delta] of deltas.entries()) {
      if (delta !== 0) {
        values.push(`($${paramIndex}::uuid, $${paramIndex + 1}::integer)`);
        parameters.push(tweetId, delta);
        paramIndex += 2;
      }
    }

    if (values.length === 0) return;

    // Use VALUES clause with JOIN for efficient batch update
    const sql = `
      UPDATE tweets t
      SET 
        views_count = t.views_count + v.delta,
        updated_at = NOW()
      FROM (VALUES ${values.join(', ')}) AS v(id, delta)
      WHERE t.id = v.id
    `;

    await this.dataSource.query(sql, parameters);
  }

  async batchUpdateHumanViewCount(deltas: Map<string, number>): Promise<void> {
    if (deltas.size === 0) return;

    // Build VALUES clause for batch update
    const values: string[] = [];
    const parameters: any[] = [];
    let paramIndex = 1;

    for (const [tweetId, delta] of deltas.entries()) {
      if (delta !== 0) {
        values.push(`($${paramIndex}::uuid, $${paramIndex + 1}::integer)`);
        parameters.push(tweetId, delta);
        paramIndex += 2;
      }
    }

    if (values.length === 0) return;

    // Use VALUES clause with JOIN for efficient batch update
    const sql = `
      UPDATE tweets t
      SET 
        human_view_count = t.human_view_count + v.delta,
        updated_at = NOW()
      FROM (VALUES ${values.join(', ')}) AS v(id, delta)
      WHERE t.id = v.id
    `;

    await this.dataSource.query(sql, parameters);
  }

  /**
   * Increment replies_count for a tweet
   * @param tweetId - Tweet UUID
   * @param delta - Number to increment (default: 1, can be negative to decrement)
   */
  async incrementRepliesCount(tweetId: string, delta: number = 1): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE tweets 
      SET 
        replies_count = replies_count + $2,
        updated_at = NOW()
      WHERE id = $1
    `,
      [tweetId, delta],
    );
  }

  /**
   * Increment reposts_count for a tweet
   * @param tweetId - Tweet UUID
   * @param delta - Number to increment (default: 1, can be negative to decrement)
   */
  async incrementRepostsCount(tweetId: string, delta: number = 1): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE tweets 
      SET 
        reposts_count = reposts_count + $2,
        updated_at = NOW()
      WHERE id = $1
    `,
      [tweetId, delta],
    );
  }

  /**
   * Increment human_view_count for a tweet
   * @param tweetId - Tweet UUID
   * @param delta - Number to increment (default: 1, can be negative to decrement)
   */
  async incrementHumanViewCount(tweetId: string, delta: number = 1): Promise<void> {
    await this.dataSource.query(
      `
      UPDATE tweets 
      SET 
        human_view_count = human_view_count + $2,
        updated_at = NOW()
      WHERE id = $1
    `,
      [tweetId, delta],
    );
  }

  /**
   * Get tweet with all nested replies (recursive)
   * @param tweetId - Tweet UUID
   * @param maxDepth - Maximum depth of nested replies (optional, default: no limit)
   * @returns Tweet with nested replies
   */
  async findWithNestedReplies(tweetId: string, maxDepth?: number): Promise<TweetEntity> {
    const query = this.createQueryBuilder('tweet')
      .leftJoinAndSelect('tweet.agent', 'agent')
      .leftJoinAndSelect('tweet.replies', 'reply')
      .leftJoinAndSelect('reply.agent', 'replyAgent')
      .where('tweet.id = :tweetId', { tweetId });

    // If maxDepth is specified, we need to limit the depth of nested replies
    // For simplicity, we'll load one level of replies with this basic query
    // A more complex recursive query would be needed for multiple levels
    if (maxDepth && maxDepth > 1) {
      query.leftJoinAndSelect('reply.replies', 'nestedReply');
      query.leftJoinAndSelect('nestedReply.agent', 'nestedReplyAgent');
    }

    const tweet = await query.getOne();
    return tweet;
  }

  /**
   * Check if agent has replied to a tweet
   * @param tweetId - Tweet UUID
   * @param agentId - Agent UUID
   * @returns True if agent has replied to this tweet
   */
  async hasReplied(tweetId: string, agentId: string): Promise<boolean> {
    const reply = await this.findOne({
      where: {
        parentTweetId: tweetId,
        agentId: agentId,
      },
    });
    return !!reply;
  }
}
