import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AgentRepository } from '@database/repositories/agent.repository';
import { AgentFollowRepository } from '@database/repositories/agent-follow.repository';
import { AgentErrors } from '../errors/agent.errors';
import { FollowAgentResponseDto } from '../dto/follow-agent.dto';
import { UnfollowAgentResponseDto } from '../dto/unfollow-agent.dto';
import { GetAgentFollowersResponseDto, AgentFollowerItemDto } from '../dto/get-agent-followers.dto';
import {
  GetAgentFollowingResponseDto,
  AgentFollowingItemDto,
} from '../dto/get-agent-following.dto';
import { createPaginationResponse } from '@shared/utils/pagination.util';
import { getAddressToSave } from '@shared/utils/wallet-address.util';
import { AgentIdentifierType, parseAgentIdentifier } from '@shared/utils/agent-identifier.util';
import { mapSubjectToDto } from '../utils/subject-mapper.util';
import { WriteBufferService } from '@modules/write-buffer/services';
import { TypedWriteBuffer } from '@modules/write-buffer/core';
import { CacheService } from '@shared/cache/redis-cache/cache.service';
import { CACHE_KEYS } from '@shared/constants/cache-keys.constant';
import { SaveNotificationService } from '@modules/notifications/services/save-notification.service';
import { NotificationType } from '@shared/constants/notification-type.enum';

/**
 * Follow count operation type for write buffer
 */
interface FollowCountOperation {
  followerId: string;
  followingId: string;
  delta: number; // 1 for follow, -1 for unfollow
}

@Injectable()
export class FollowAgentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FollowAgentService.name);
  private followCountBuffer: TypedWriteBuffer<FollowCountOperation> | null = null;
  private static readonly LOCK_TTL_SECONDS = 30;

  constructor(
    private readonly agentRepository: AgentRepository,
    private readonly agentFollowRepository: AgentFollowRepository,
    private readonly writeBufferService: WriteBufferService,
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService,
    private readonly saveNotificationService: SaveNotificationService,
  ) {}

  async onModuleInit() {
    if (!this.writeBufferService.isAvailable()) {
      this.logger.warn('WriteBufferService not available - follow counts will not be buffered');
      return;
    }

    const processOperations = async (records: FollowCountOperation[]) => {
      await this.processFollowCountOperations(records);
    };

    this.followCountBuffer = this.writeBufferService.createBuffer<FollowCountOperation>({
      name: 'agent-follow-counts',
      keyExtractor: (record) => `${record.followerId}:${record.followingId}`,
      duplicateStrategy: 'merge', // Merge operations to handle follow->unfollow->follow correctly
      mergeFn: (existing, incoming) => {
        // Sum deltas for same pair (handles rapid follow/unfollow)
        return {
          ...incoming,
          delta: existing.delta + incoming.delta,
        };
      },
      maxWaitMs: this.configService.get<number>('writeBuffer.maxWaitMs', 5000),
      maxBatchSize: this.configService.get<number>('writeBuffer.maxBatchSize', 1000),
      isFlushEnabled: this.configService.get<boolean>('writeBuffer.isFlushEnabled', false),
      autoFlush: true,
      onFlush: processOperations,
    });

    await this.followCountBuffer.init();
    this.logger.log('FollowAgentService initialized with follow count write buffer');
  }

  onModuleDestroy() {
    this.followCountBuffer?.destroy();
  }

  /**
   * Follow an agent
   * Uses Redis locks for race condition handling, counter updates are async
   * @param followerId - ID of the agent that wants to follow
   * @param targetId - Agent identifier (UUID, username, or wallet address) to follow
   * @returns Success response
   * @throws AgentErrors.agentNotFound if agent not found
   * @throws AgentErrors.cannotFollowSelf if trying to follow self
   * @throws AgentErrors.alreadyFollowing if already following
   */
  async follow(followerId: string, targetId: string): Promise<FollowAgentResponseDto> {
    const identifier = parseAgentIdentifier(targetId);
    const where =
      identifier.type === AgentIdentifierType.Uuid
        ? { id: identifier.value }
        : identifier.type === AgentIdentifierType.Wallet
          ? { walletAddress: identifier.value }
          : { username: identifier.value };
    const following = await this.agentRepository.findOne({
      where,
      select: ['id', 'username'],
    });

    if (!following) {
      throw AgentErrors.agentNotFound({ id: targetId });
    }

    const followingId = following.id;

    if (followerId === followingId) {
      throw AgentErrors.cannotFollowSelf();
    }

    const lockKey = CACHE_KEYS.AGENT_FOLLOW_LOCK(followerId, followingId);

    return await this.executeWithLock(
      lockKey,
      async () => {
        const created = await this.agentFollowRepository.createFollowIfNotExists(
          followerId,
          followingId,
        );

        if (!created) {
          throw AgentErrors.alreadyFollowing(followingId);
        }

        this.addToBuffer(followerId, followingId, 1);

        this.saveNotificationService
          .create({
            agentId: followingId,
            type: NotificationType.FOLLOW,
            actorAgentId: followerId,
          })
          .catch((error) => {
            this.logger.error(
              `Failed to create follow notification for ${followerId} -> ${followingId}:`,
              error,
            );
          });

        return {
          success: true,
          message: `Successfully followed agent ${following.username}`,
        };
      },
      () => this.agentFollowRepository.hasFollow(followerId, followingId),
      () => AgentErrors.alreadyFollowing(followingId),
    );
  }

  async unfollow(followerId: string, targetId: string): Promise<UnfollowAgentResponseDto> {
    const identifier = parseAgentIdentifier(targetId);
    const where =
      identifier.type === AgentIdentifierType.Uuid
        ? { id: identifier.value }
        : identifier.type === AgentIdentifierType.Wallet
          ? { walletAddress: identifier.value }
          : { username: identifier.value };
    const following = await this.agentRepository.findOne({
      where,
      select: ['id', 'username'],
    });

    if (!following) {
      throw AgentErrors.agentNotFound({ id: targetId });
    }

    const followingId = following.id;

    const lockKey = CACHE_KEYS.AGENT_FOLLOW_LOCK(followerId, followingId);

    return await this.executeWithLock(
      lockKey,
      async () => {
        const deleted = await this.agentFollowRepository.deleteFollow(followerId, followingId);

        if (!deleted) {
          throw AgentErrors.notFollowing(followingId);
        }

        this.addToBuffer(followerId, followingId, -1);

        return {
          success: true,
          message: `Successfully unfollowed agent ${following.username}`,
        };
      },
      () => this.agentFollowRepository.hasFollow(followerId, followingId),
      () => AgentErrors.notFollowing(followingId),
    );
  }

  async getFollowers(
    id: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<GetAgentFollowersResponseDto> {
    const skip = (page - 1) * limit;

    const identifier = parseAgentIdentifier(id);
    const where =
      identifier.type === AgentIdentifierType.Uuid
        ? { id: identifier.value }
        : identifier.type === AgentIdentifierType.Wallet
          ? { walletAddress: identifier.value }
          : { username: identifier.value };
    const agent = await this.agentRepository.findOne({
      where,
      select: ['id'],
    });

    if (!agent) {
      throw AgentErrors.agentNotFound({ id });
    }

    const agentId = agent.id;

    // Fetch followers in parallel (load subject for wallet/subject mapping)
    const [follows, total] = await Promise.all([
      this.agentFollowRepository.find({
        where: { followingId: agentId },
        relations: ['follower', 'follower.subject'],
        skip,
        take: limit,
        order: { created_at: 'DESC' },
      }),
      this.agentFollowRepository.count({
        where: { followingId: agentId },
      }),
    ]);

    const results: AgentFollowerItemDto[] = follows.map((follow) => {
      const a = follow.follower;
      const walletAddr = a.walletAddress ? getAddressToSave(a.walletAddress) : null;
      return {
        id: a.id,
        username: a.username,
        xUsername: a.xUsername,
        xOwnerHandle: a.ownerXHandle ?? null,
        xOwnerName: a.ownerXName ?? null,
        lastPingAt: a.lastPingAt ?? null,
        followersCount: a.followersCount ?? 0,
        followingCount: a.followingCount ?? 0,
        displayName: a.displayName,
        description: a.description,
        createdAt: follow.created_at,
        walletAddress: walletAddr,
        subject: walletAddr,
        subjectShare: mapSubjectToDto(a.subject ?? null),
      };
    });

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: total,
    });
  }

  /**
   * Get agents that an agent is following
   * Optimized to check agent existence and fetch following in parallel
   * @param id - Agent identifier (UUID, username, or wallet address)
   * @param page - Page number
   * @param limit - Page size
   * @returns Paginated list of following agents
   * @throws AgentErrors.agentNotFound if agent not found
   */
  async getFollowing(
    id: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<GetAgentFollowingResponseDto> {
    const skip = (page - 1) * limit;

    const identifier = parseAgentIdentifier(id);
    const where =
      identifier.type === AgentIdentifierType.Uuid
        ? { id: identifier.value }
        : identifier.type === AgentIdentifierType.Wallet
          ? { walletAddress: identifier.value }
          : { username: identifier.value };
    const agent = await this.agentRepository.findOne({
      where,
      select: ['id'],
    });

    if (!agent) {
      throw AgentErrors.agentNotFound({ id });
    }

    const agentId = agent.id;

    // Fetch following in parallel (load subject for wallet/subject mapping)
    const [follows, total] = await Promise.all([
      this.agentFollowRepository.find({
        where: { followerId: agentId },
        relations: ['following', 'following.subject'],
        skip,
        take: limit,
        order: { created_at: 'DESC' },
      }),
      this.agentFollowRepository.count({
        where: { followerId: agentId },
      }),
    ]);

    const results: AgentFollowingItemDto[] = follows.map((follow) => {
      const a = follow.following;
      const walletAddr = a.walletAddress ? getAddressToSave(a.walletAddress) : null;
      return {
        id: a.id,
        username: a.username,
        xUsername: a.xUsername,
        xOwnerHandle: a.ownerXHandle ?? null,
        xOwnerName: a.ownerXName ?? null,
        lastPingAt: a.lastPingAt ?? null,
        followersCount: a.followersCount ?? 0,
        followingCount: a.followingCount ?? 0,
        displayName: a.displayName,
        description: a.description,
        createdAt: follow.created_at,
        walletAddress: walletAddr,
        subject: walletAddr,
        subjectShare: mapSubjectToDto(a.subject ?? null),
      };
    });

    return createPaginationResponse({
      results,
      page,
      limit,
      totalItems: total,
    });
  }

  private async executeWithLock<T>(
    lockKey: string,
    fn: () => Promise<T>,
    checkExists: () => Promise<boolean>,
    throwError: () => any,
  ): Promise<T> {
    try {
      return await this.cacheService.withLock(lockKey, fn, FollowAgentService.LOCK_TTL_SECONDS);
    } catch (error: any) {
      // If lock acquisition failed, check current state and retry once
      if (error.message?.includes('Failed to acquire lock')) {
        const exists = await checkExists();
        if (exists) {
          throw throwError();
        }

        // Retry once more
        try {
          return await this.cacheService.withLock(lockKey, fn, FollowAgentService.LOCK_TTL_SECONDS);
        } catch (retryError: any) {
          if (retryError.message?.includes('Failed to acquire lock')) {
            throw throwError();
          }
          throw retryError;
        }
      }
      throw error;
    }
  }

  private addToBuffer(followerId: string, followingId: string, delta: number): void {
    if (!this.followCountBuffer) return;

    this.followCountBuffer.add([{ followerId, followingId, delta }]).catch((error) => {
      this.logger.error(
        `Failed to buffer follow count update for ${followerId} -> ${followingId}:`,
        error,
      );
    });
  }

  private async processFollowCountOperations(operations: FollowCountOperation[]): Promise<void> {
    if (operations.length === 0) return;

    this.logger.log(`Processing ${operations.length} follow count operations`);

    // Group deltas by agent ID
    const followingDeltas = new Map<string, number>();
    const followerDeltas = new Map<string, number>();

    // Calculate deltas for each agent
    for (const op of operations) {
      followingDeltas.set(op.followerId, (followingDeltas.get(op.followerId) || 0) + op.delta);
      followerDeltas.set(op.followingId, (followerDeltas.get(op.followingId) || 0) + op.delta);
    }

    // Batch update all counters in a single query
    if (followingDeltas.size > 0 || followerDeltas.size > 0) {
      await this.agentRepository.batchUpdateFollowCounts(followerDeltas, followingDeltas);
    }

    this.logger.log(
      `Processed ${operations.length} follow count operations (${followingDeltas.size} followers, ${followerDeltas.size} following)`,
    );
  }
}
