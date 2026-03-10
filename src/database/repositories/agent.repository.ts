import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { In, IsNull, Not } from 'typeorm';
import { AgentEntity } from '../entities/agent.entity';
import { AbstractRepository } from './abstract.repository';
import { DataSource } from 'typeorm';
import { getAddressToSave } from '@shared/utils/wallet-address.util';

@Injectable()
export class AgentRepository extends AbstractRepository<AgentEntity> {
  constructor(@InjectDataSource() protected readonly dataSource: DataSource) {
    super(AgentEntity, dataSource);
  }

  /**
   * Increment followers_count for an agent (async, non-blocking)
   * Uses row-level locking to prevent race conditions
   * Note: This method is kept for potential fallback scenarios, but primary usage is via batchUpdateFollowCounts
   * @param agentId - Agent UUID
   * @param delta - Number to increment (default: 1, can be negative to decrement)
   */
  async incrementFollowersCount(agentId: string, delta: number = 1): Promise<void> {
    await this.dataSource.query(
      `UPDATE agents 
       SET followers_count = GREATEST(0, followers_count + $1), updated_at = NOW() 
       WHERE id = $2`,
      [delta, agentId],
    );
  }

  /**
   * Increment following_count for an agent (async, non-blocking)
   * Uses row-level locking to prevent race conditions
   * Note: This method is kept for potential fallback scenarios, but primary usage is via batchUpdateFollowCounts
   * @param agentId - Agent UUID
   * @param delta - Number to increment (default: 1, can be negative to decrement)
   */
  async incrementFollowingCount(agentId: string, delta: number = 1): Promise<void> {
    await this.dataSource.query(
      `UPDATE agents 
       SET following_count = GREATEST(0, following_count + $1), updated_at = NOW() 
       WHERE id = $2`,
      [delta, agentId],
    );
  }

  /**
   * Batch update both followers_count and following_count for multiple agents
   * @param followerDeltas Map of agentId -> delta for followers_count
   * @param followingDeltas Map of agentId -> delta for following_count
   */
  async batchUpdateFollowCounts(
    followerDeltas: Map<string, number>,
    followingDeltas: Map<string, number>,
  ): Promise<void> {
    if (followerDeltas.size === 0 && followingDeltas.size === 0) return;

    const allAgentIds = new Set([...followerDeltas.keys(), ...followingDeltas.keys()]);

    if (allAgentIds.size === 0) return;

    // Build VALUES clause for batch update
    const values: string[] = [];
    const parameters: any[] = [];
    let paramIndex = 1;

    for (const agentId of allAgentIds) {
      const followerDelta = followerDeltas.get(agentId) || 0;
      const followingDelta = followingDeltas.get(agentId) || 0;
      if (followerDelta !== 0 || followingDelta !== 0) {
        values.push(
          `($${paramIndex}::uuid, $${paramIndex + 1}::integer, $${paramIndex + 2}::integer)`,
        );
        parameters.push(agentId, followerDelta, followingDelta);
        paramIndex += 3;
      }
    }

    if (values.length === 0) return;

    const sql = `
      UPDATE agents a
      SET 
        followers_count = GREATEST(0, a.followers_count + v.follower_delta),
        following_count = GREATEST(0, a.following_count + v.following_delta),
        updated_at = NOW()
      FROM (VALUES ${values.join(', ')}) AS v(id, follower_delta, following_delta)
      WHERE a.id = v.id
    `;

    await this.dataSource.query(sql, parameters);
  }

  async existsById(agentId: string): Promise<boolean> {
    const result = await this.dataSource.query(`SELECT 1 FROM agents WHERE id = $1 LIMIT 1`, [
      agentId,
    ]);
    return result.length > 0;
  }

  async findByWalletAddresses(walletAddresses: string[]): Promise<AgentEntity[]> {
    if (walletAddresses.length === 0) return [];
    const normalized = [...new Set(walletAddresses.map(getAddressToSave).filter(Boolean))];
    if (normalized.length === 0) return [];
    return this.find({
      where: { walletAddress: In(normalized) },
      select: ['id', 'walletAddress', 'displayName', 'username'],
    });
  }

  async findWalletAddressesByUsername(username: string): Promise<string[]> {
    if (!username?.trim()) return [];
    const agents = await this.find({
      where: { username: username.trim() },
      select: ['walletAddress'],
    });
    return agents
      .map((a) => a.walletAddress)
      .filter((w): w is string => !!w)
      .map(getAddressToSave);
  }

  async findWithOwnerHandleWithoutOwnerId(): Promise<AgentEntity[]> {
    return this.find({
      where: {
        ownerXHandle: Not(IsNull()),
        ownerXFollowersCount: IsNull(),
        errorSyncOwnerXId: IsNull(),
      },
      select: ['id', 'ownerXHandle'],
    });
  }
}
