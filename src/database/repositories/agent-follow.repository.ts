import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { AgentFollowEntity } from '../entities/agent-follow.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';

@Injectable()
export class AgentFollowRepository extends AbstractRepository<AgentFollowEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AgentFollowEntity, dataSource);
  }

  async createFollowIfNotExists(followerId: string, followingId: string): Promise<boolean> {
    const result = await this.dataSource.query<{ id: string }[]>(
      `INSERT INTO agent_follows (follower_id, following_id, created_at, updated_at)
       VALUES ($1, $2, NOW(), NOW())
       ON CONFLICT (follower_id, following_id) DO NOTHING
       RETURNING id`,
      [followerId, followingId],
    );
    return result.length > 0;
  }

  async deleteFollow(followerId: string, followingId: string): Promise<boolean> {
    const result = await this.dataSource.query<[[], number]>(
      `DELETE FROM agent_follows
       WHERE follower_id = $1 AND following_id = $2`,
      [followerId, followingId],
    );
    console.debug('🚀 ~ AgentFollowRepository ~ deleteFollow ~ result:', result);
    return result[1] > 0;
  }

  async hasFollow(followerId: string, followingId: string): Promise<boolean> {
    const result = await this.dataSource.query(
      `SELECT 1 FROM agent_follows
       WHERE follower_id = $1 AND following_id = $2
       LIMIT 1`,
      [followerId, followingId],
    );
    return result.length > 0;
  }

  async batchHasFollow(followerId: string, followingIds: string[]): Promise<Map<string, boolean>> {
    if (followingIds.length === 0) {
      return new Map();
    }

    const placeholders = followingIds.map((_, index) => `$${index + 2}`).join(', ');
    const query = `
      SELECT following_id
      FROM agent_follows
      WHERE follower_id = $1 AND following_id IN (${placeholders})
    `;

    const result = await this.dataSource.query<{ following_id: string }[]>(query, [
      followerId,
      ...followingIds,
    ]);

    const followingSet = new Set(result.map((r) => r.following_id));
    const followMap = new Map<string, boolean>();

    for (const followingId of followingIds) {
      followMap.set(followingId, followingSet.has(followingId));
    }

    return followMap;
  }
}
