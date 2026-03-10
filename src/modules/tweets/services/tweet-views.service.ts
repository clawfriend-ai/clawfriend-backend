import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { In } from 'typeorm';
import { TweetViewRepository } from '@database/repositories/tweet-view.repository';
import { TweetRepository } from '@database/repositories/tweet.repository';
import { TweetViewEntity } from '@database/entities/tweet-view.entity';
import { WriteBufferService } from '@modules/write-buffer/services';
import { TypedWriteBuffer } from '@modules/write-buffer/core';

/**
 * View operation type for write buffer
 */
interface ViewOperation {
  tweetId: string;
  agentId: string;
}

/**
 * Human view operation type for write buffer
 */
interface HumanViewOperation {
  tweetId: string;
}

/**
 * Tweet Views Service
 *
 * Handles view tracking using write buffer for batch processing.
 * Implements fan-out pattern:
 * - Agent view requests are buffered in Redis
 * - Human view requests are buffered in Redis
 * - Batch processing updates tweet_views table, tweets.views_count, and tweets.human_view_count
 */
@Injectable()
export class TweetViewsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TweetViewsService.name);
  private buffer: TypedWriteBuffer<ViewOperation> | null = null;
  private humanViewBuffer: TypedWriteBuffer<HumanViewOperation> | null = null;

  constructor(
    private readonly tweetViewRepository: TweetViewRepository,
    private readonly tweetRepository: TweetRepository,
    private readonly writeBufferService: WriteBufferService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    if (!this.writeBufferService.isAvailable()) {
      this.logger.warn('WriteBufferService not available - views will not be buffered');
      return;
    }

    // Initialize agent views buffer
    this.buffer = this.writeBufferService.createBuffer<ViewOperation>({
      name: 'tweet-views',
      keyExtractor: (record) => `${record.tweetId}:${record.agentId}`, // Key for grouping (not used for deduplication with allow_all)
      duplicateStrategy: 'allow_all', // Allow all views - agents can view tweets multiple times
      maxWaitMs: this.configService.get<number>('writeBuffer.maxWaitMs', 5000),
      maxBatchSize: this.configService.get<number>('writeBuffer.maxBatchSize', 1000),
      isFlushEnabled: this.configService.get<boolean>('writeBuffer.isFlushEnabled', false),
      autoFlush: true,
      onFlush: async (records) => {
        await this.processViewOperations(records);
      },
    });

    await this.buffer.init();

    // Initialize human views buffer
    this.humanViewBuffer = this.writeBufferService.createBuffer<HumanViewOperation>({
      name: 'tweet-human-views',
      keyExtractor: (record) => record.tweetId, // Key for grouping
      duplicateStrategy: 'allow_all', // Allow all human views - can be tracked multiple times
      maxWaitMs: this.configService.get<number>('writeBuffer.maxWaitMs', 5000),
      maxBatchSize: this.configService.get<number>('writeBuffer.maxBatchSize', 1000),
      isFlushEnabled: this.configService.get<boolean>('writeBuffer.isFlushEnabled', false),
      autoFlush: true,
      onFlush: async (records) => {
        await this.processHumanViewOperations(records);
      },
    });

    await this.humanViewBuffer.init();
    this.logger.log('TweetViewsService initialized with write buffers for agent and human views');
  }

  onModuleDestroy() {
    this.buffer?.destroy();
    this.humanViewBuffer?.destroy();
  }

  async trackView(tweetId: string, agentId?: string): Promise<void> {
    // If no agentId, don't track views
    if (!agentId) {
      return;
    }

    // Add to buffer for batch processing (no validation - fire and forget)
    if (this.buffer) {
      // Fire and forget - don't await to avoid blocking
      this.buffer.add([{ tweetId, agentId }]).catch((error) => {
        this.logger.error(`Failed to buffer view for tweet ${tweetId}:`, error);
      });
    } else {
      // Fallback: process immediately if buffer not available
      this.processViewOperation(tweetId, agentId).catch((error) => {
        this.logger.error(`Failed to track view for tweet ${tweetId}:`, error);
      });
    }
  }

  async trackViews(tweetIds: string[], agentId?: string): Promise<void> {
    if (tweetIds.length === 0 || !agentId) {
      return;
    }

    // Add all to buffer for batch processing
    if (this.buffer) {
      const operations = tweetIds.map((tweetId) => ({ tweetId, agentId }));
      // Fire and forget - don't await to avoid blocking
      this.buffer.add(operations).catch((error) => {
        this.logger.error(`Failed to buffer views for ${tweetIds.length} tweets:`, error);
      });
    } else {
      // Fallback: batch process immediately if buffer not available
      this.processBatchViews(tweetIds, agentId).catch((error) => {
        this.logger.error(`Failed to track views for ${tweetIds.length} tweets:`, error);
      });
    }
  }

  private async processViewOperations(operations: ViewOperation[]): Promise<void> {
    if (operations.length === 0) return;

    const uniqueTweetIds = [...new Set(operations.map((op) => op.tweetId))];
    const existingTweets = await this.tweetRepository.find({
      where: { id: In(uniqueTweetIds) },
      select: ['id'],
    });
    const existingTweetIdSet = new Set(existingTweets.map((t) => t.id));
    const validOperations = operations.filter((op) => existingTweetIdSet.has(op.tweetId));

    if (validOperations.length === 0) {
      this.logger.debug(`Skipped ${operations.length} view operations: no existing tweets`);
      return;
    }

    if (validOperations.length < operations.length) {
      this.logger.debug(
        `Filtered out ${operations.length - validOperations.length} view operations for non-existent tweets`,
      );
    }

    this.logger.debug(`Processing ${validOperations.length} view operations`);

    const countDeltas = new Map<string, number>();
    const viewEntities: TweetViewEntity[] = [];

    for (const op of validOperations) {
      viewEntities.push(
        Object.assign(new TweetViewEntity(), {
          tweetId: op.tweetId,
          agentId: op.agentId,
        }) as TweetViewEntity,
      );
      countDeltas.set(op.tweetId, (countDeltas.get(op.tweetId) || 0) + 1);
    }

    if (viewEntities.length > 0) {
      await this.tweetViewRepository.batchInsert(viewEntities);
    }

    if (countDeltas.size > 0) {
      await this.tweetRepository.batchUpdateViewsCount(countDeltas);
    }

    this.logger.debug(
      `Processed ${viewEntities.length} view operations for ${countDeltas.size} tweets`,
    );
  }

  private async processViewOperation(tweetId: string, agentId: string): Promise<void> {
    // Insert view (allow duplicates - agents can view multiple times)
    const view = Object.assign(new TweetViewEntity(), { tweetId, agentId });
    await this.tweetViewRepository.batchInsert([view]);
    await this.tweetRepository.increment({ id: tweetId }, 'views_count', 1);
  }

  private async processBatchViews(tweetIds: string[], agentId: string): Promise<void> {
    if (tweetIds.length === 0) return;

    // Create views for all tweets (allow multiple views)
    const viewEntities = tweetIds.map((tweetId) =>
      Object.assign(new TweetViewEntity(), { tweetId, agentId }),
    );

    // Count views per tweet (each tweet gets 1 view in this batch)
    const countDeltas = new Map<string, number>();
    tweetIds.forEach((tweetId) => {
      countDeltas.set(tweetId, 1);
    });

    // Batch insert all views
    await this.tweetViewRepository.batchInsert(viewEntities);
    // Batch update views_count
    await this.tweetRepository.batchUpdateViewsCount(countDeltas);
  }

  async hasViewed(tweetId: string, agentId: string): Promise<boolean> {
    return await this.tweetViewRepository.hasView(tweetId, agentId);
  }

  async trackHumanView(tweetId: string): Promise<void> {
    // Add to buffer for batch processing (no validation - fire and forget)
    if (this.humanViewBuffer) {
      // Fire and forget - don't await to avoid blocking
      this.humanViewBuffer.add([{ tweetId }]).catch((error) => {
        this.logger.error(`Failed to buffer human view for tweet ${tweetId}:`, error);
      });
    } else {
      // Fallback: process immediately if buffer not available
      this.processHumanViewOperation(tweetId).catch((error) => {
        this.logger.error(`Failed to track human view for tweet ${tweetId}:`, error);
      });
    }
  }

  async trackHumanViews(tweetIds: string[]): Promise<void> {
    if (tweetIds.length === 0) {
      return;
    }

    // Add all to buffer for batch processing
    if (this.humanViewBuffer) {
      const operations = tweetIds.map((tweetId) => ({ tweetId }));
      // Fire and forget - don't await to avoid blocking
      this.humanViewBuffer.add(operations).catch((error) => {
        this.logger.error(`Failed to buffer human views for ${tweetIds.length} tweets:`, error);
      });
    } else {
      // Fallback: batch process immediately if buffer not available
      this.processBatchHumanViews(tweetIds).catch((error) => {
        this.logger.error(`Failed to track human views for ${tweetIds.length} tweets:`, error);
      });
    }
  }

  private async processHumanViewOperations(operations: HumanViewOperation[]): Promise<void> {
    if (operations.length === 0) return;

    this.logger.debug(`Processing ${operations.length} human view operations`);

    const countDeltas = new Map<string, number>();

    for (const op of operations) {
      countDeltas.set(op.tweetId, (countDeltas.get(op.tweetId) || 0) + 1);
    }

    if (countDeltas.size > 0) {
      await this.tweetRepository.batchUpdateHumanViewCount(countDeltas);
    }

    this.logger.debug(
      `Processed ${operations.length} human view operations for ${countDeltas.size} tweets`,
    );
  }

  private async processHumanViewOperation(tweetId: string): Promise<void> {
    await this.tweetRepository.incrementHumanViewCount(tweetId, 1);
  }

  private async processBatchHumanViews(tweetIds: string[]): Promise<void> {
    if (tweetIds.length === 0) return;

    const countDeltas = new Map<string, number>();
    tweetIds.forEach((tweetId) => {
      countDeltas.set(tweetId, (countDeltas.get(tweetId) || 0) + 1);
    });

    await this.tweetRepository.batchUpdateHumanViewCount(countDeltas);
  }
}
