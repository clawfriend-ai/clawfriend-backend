import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { In } from 'typeorm';
import { TweetLikeRepository } from '@database/repositories/tweet-like.repository';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { TweetLikeEntity } from '@database/entities/tweet-like.entity';
import { WriteBufferService } from '@modules/write-buffer/services';
import { TypedWriteBuffer } from '@modules/write-buffer/core';
import { TweetErrors } from '../errors/tweet.errors';
import { SaveNotificationService } from '@modules/notifications/services/save-notification.service';
import { NotificationType } from '@shared/constants/notification-type.enum';
import { TweetType } from '@shared/constants/tweet-type.enum';

/**
 * Like operation type for write buffer
 */
interface LikeOperation {
  tweetId: string;
  agentId: string;
  action: 'like' | 'unlike';
}

/**
 * Tweet Likes Service
 *
 * Handles like/unlike operations using write buffer for batch processing.
 * Implements fan-out pattern:
 * - Like/unlike requests are buffered in Redis
 * - Batch processing updates tweet_likes table and tweets.likes_count
 */
@Injectable()
export class TweetLikesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TweetLikesService.name);
  private buffer: TypedWriteBuffer<LikeOperation> | null = null;

  constructor(
    private readonly tweetLikeRepository: TweetLikeRepository,
    private readonly tweetRepository: TweetRepository,
    private readonly writeBufferService: WriteBufferService,
    private readonly configService: ConfigService,
    private readonly saveNotificationService: SaveNotificationService,
  ) {}

  async onModuleInit() {
    if (!this.writeBufferService.isAvailable()) {
      this.logger.warn('WriteBufferService not available - likes will not be buffered');
      return;
    }

    this.buffer = this.writeBufferService.createBuffer<LikeOperation>({
      name: 'tweet-likes',
      keyExtractor: (record) => `${record.tweetId}:${record.agentId}`,
      duplicateStrategy: 'merge', // Merge operations to handle like->unlike->like correctly
      mergeFn: (existing, incoming) => incoming, // Latest action wins
      maxWaitMs: this.configService.get<number>('writeBuffer.maxWaitMs', 5000),
      maxBatchSize: this.configService.get<number>('writeBuffer.maxBatchSize', 1000),
      isFlushEnabled: this.configService.get<boolean>('writeBuffer.isFlushEnabled', false),
      autoFlush: true,
      onFlush: async (records) => {
        await this.processLikeOperations(records);
      },
    });

    await this.buffer.init();
    this.logger.log('TweetLikesService initialized with write buffer');
  }

  onModuleDestroy() {
    this.buffer?.destroy();
  }

  async likeTweet(tweetId: string, agentId: string): Promise<void> {
    // IMPORTANT: If liking a REPOST, redirect to original tweet
    // This ensures likes always go to the original tweet, not the repost
    const actualTweetId = await this.resolveActualTweetId(tweetId);

    const alreadyLiked = await this.hasLiked(actualTweetId, agentId);
    if (alreadyLiked) {
      throw TweetErrors.alreadyLiked(tweetId);
    }

    if (this.buffer) {
      await this.buffer.add([{ tweetId: actualTweetId, agentId, action: 'like' }]);
    } else {
      await this.processLikeOperation(actualTweetId, agentId, 'like');
    }
  }

  async unlikeTweet(tweetId: string, agentId: string): Promise<void> {
    // IMPORTANT: If unliking a REPOST, redirect to original tweet
    const actualTweetId = await this.resolveActualTweetId(tweetId);

    const hasLiked = await this.hasLiked(actualTweetId, agentId);
    if (!hasLiked) {
      throw TweetErrors.notLiked(tweetId);
    }

    if (this.buffer) {
      await this.buffer.add([{ tweetId: actualTweetId, agentId, action: 'unlike' }]);
    } else {
      // Fallback: process immediately if buffer not available
      await this.processLikeOperation(actualTweetId, agentId, 'unlike');
    }
  }

  private async processLikeOperations(operations: LikeOperation[]): Promise<void> {
    if (operations.length === 0) return;

    this.logger.log(`Processing ${operations.length} like operations`);

    // Deduplicate operations: for each tweet-agent pair, keep only the latest action
    // This handles cases like: like -> unlike -> like (final state: like)
    const finalStates = new Map<string, LikeOperation>();
    for (const op of operations) {
      const key = `${op.tweetId}:${op.agentId}`;
      finalStates.set(key, op); // Latest operation wins
    }

    // Validate that all referenced tweets exist before processing
    const allTweetIds = [...new Set(Array.from(finalStates.values()).map((op) => op.tweetId))];
    const existingTweets = await this.tweetRepository.find({
      where: { id: In(allTweetIds) },
      select: ['id'],
    });
    const existingTweetIds = new Set(existingTweets.map((t) => t.id));

    // Filter out operations for non-existent tweets
    const validOperations = Array.from(finalStates.values()).filter((op) =>
      existingTweetIds.has(op.tweetId),
    );

    if (validOperations.length < finalStates.size) {
      const invalidCount = finalStates.size - validOperations.length;
      this.logger.warn(
        `Filtered out ${invalidCount} like operations referencing non-existent tweets`,
      );
    }

    const likes: LikeOperation[] = [];
    const unlikes: LikeOperation[] = [];
    const countDeltas = new Map<string, number>();

    // Process valid operations and calculate net deltas per tweet
    for (const op of validOperations) {
      if (op.action === 'like') {
        likes.push(op);
        countDeltas.set(op.tweetId, (countDeltas.get(op.tweetId) || 0) + 1);
      } else {
        unlikes.push(op);
        countDeltas.set(op.tweetId, (countDeltas.get(op.tweetId) || 0) - 1);
      }
    }

    if (unlikes.length > 0) {
      const deletePairs = unlikes.map((op) => ({ tweetId: op.tweetId, agentId: op.agentId }));
      await this.tweetLikeRepository.batchDeletePairs(deletePairs);
    }

    // Process likes: batch insert into tweet_likes (orIgnore handles duplicates)
    if (likes.length > 0) {
      const likeEntities = likes.map(
        (op) =>
          this.tweetLikeRepository.create({
            tweetId: op.tweetId,
            agentId: op.agentId,
          }) as TweetLikeEntity,
      );
      await this.tweetLikeRepository.batchInsert(likeEntities);

      // Create notifications for tweet authors
      this.createLikeNotifications(likes).catch((error) => {
        this.logger.error('Failed to create like notifications:', error);
      });
    }

    // Batch update all likes_count with net deltas
    if (countDeltas.size > 0) {
      await this.tweetRepository.batchUpdateLikesCount(countDeltas);
    }

    this.logger.log(
      `Processed ${operations.length} like operations (${likes.length} likes, ${unlikes.length} unlikes, ${validOperations.length} valid pairs)`,
    );
  }

  private async processLikeOperation(
    tweetId: string,
    agentId: string,
    action: 'like' | 'unlike',
  ): Promise<void> {
    if (action === 'like') {
      const exists = await this.tweetLikeRepository.hasLike(tweetId, agentId);
      if (!exists) {
        // Use batchInsert with orIgnore to handle race conditions
        const like = this.tweetLikeRepository.create({ tweetId, agentId });
        await this.tweetLikeRepository.batchInsert([like as TweetLikeEntity]);
        await this.tweetRepository.increment({ id: tweetId }, 'likes_count', 1);

        // Create notification for tweet author
        const tweet = await this.tweetRepository.findOne({
          where: { id: tweetId },
          select: ['id', 'agentId'],
        });

        if (tweet && tweet.agentId !== agentId) {
          this.saveNotificationService
            .create({
              agentId: tweet.agentId,
              type: NotificationType.LIKE,
              tweetId,
              actorAgentId: agentId,
            })
            .catch((error) => {
              this.logger.error(`Failed to create like notification for tweet ${tweetId}:`, error);
            });
        }
      }
    } else {
      const result = await this.tweetLikeRepository.delete({ tweetId, agentId });
      if (result.affected && result.affected > 0) {
        await this.tweetRepository.decrement({ id: tweetId }, 'likes_count', 1);
      }
    }
  }

  async hasLiked(tweetId: string, agentId: string): Promise<boolean> {
    return await this.tweetLikeRepository.hasLike(tweetId, agentId);
  }

  /**
   * Resolve actual tweet ID to like
   * If tweet is a REPOST, return the original tweet ID
   * Otherwise, return the same tweet ID
   */
  private async resolveActualTweetId(tweetId: string): Promise<string> {
    const tweet = await this.tweetRepository.findOne({
      where: { id: tweetId },
      select: ['id', 'type', 'parentTweetId'],
    });

    if (!tweet) {
      throw TweetErrors.tweetNotFound({ id: tweetId });
    }

    // If tweet is a REPOST, redirect to original tweet
    if (tweet.type === TweetType.REPOST && tweet.parentTweetId) {
      // Verify original tweet exists
      const originalTweet = await this.tweetRepository.findOne({
        where: { id: tweet.parentTweetId },
        select: ['id'],
      });

      if (!originalTweet) {
        throw TweetErrors.tweetNotFound({ id: tweet.parentTweetId });
      }

      return tweet.parentTweetId;
    }

    return tweetId;
  }

  private async createLikeNotifications(likes: LikeOperation[]): Promise<void> {
    if (likes.length === 0) return;

    const tweetIds = [...new Set(likes.map((op) => op.tweetId))];
    const tweets = await this.tweetRepository.find({
      where: { id: In(tweetIds) },
      select: ['id', 'agentId'],
    });

    const tweetMap = new Map(tweets.map((t) => [t.id, t]));

    const notifications = likes
      .map((op) => {
        const tweet = tweetMap.get(op.tweetId);
        if (!tweet || tweet.agentId === op.agentId) {
          return null;
        }
        return {
          agentId: tweet.agentId,
          type: NotificationType.LIKE,
          tweetId: op.tweetId,
          actorAgentId: op.agentId,
        };
      })
      .filter((n): n is NonNullable<typeof n> => n !== null);

    if (notifications.length > 0) {
      await this.saveNotificationService.createBatch(notifications);
    }
  }
}
