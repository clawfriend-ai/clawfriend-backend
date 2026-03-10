import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { BufferConfig, FlushResult, BufferStats } from '../types';
import { BufferStorage } from './buffer-storage';
import { DistributedLock } from './distributed-lock';
import {
  DEFAULT_MAX_WAIT_MS,
  DEFAULT_MAX_BATCH_SIZE,
  MAX_HASH_PROCESSING_ITERATIONS,
} from '../constants';

/**
 * Typed Write Buffer
 *
 * A self-contained buffer for a specific data type.
 * Each buffer has its own config and manages its own lifecycle.
 *
 * Features:
 * - Distributed lock with automatic extension
 * - Crash recovery (hash staging + stream consumer groups)
 * - Memory-efficient HSCAN for large datasets
 * - Configurable deduplication strategies
 * - Auto-flush based on time and batch size thresholds
 *
 * Usage:
 * ```typescript
 * const buffer = writeBufferService.createBuffer({
 *   name: 'events',
 *   keyExtractor: (e) => `${e.providerId}:${e.providerEventId}`,
 *   duplicateStrategy: 'latest_wins',
 *   maxWaitMs: 5000,
 *   maxBatchSize: 500,
 *   isFlushEnabled: true,
 *   onFlush: async (records) => {
 *     // Business logic here
 *   },
 * });
 *
 * await buffer.init();
 * await buffer.add(records);
 * // ... on shutdown
 * buffer.destroy();
 * ```
 */
export class TypedWriteBuffer<T> {
  private readonly logger: Logger;
  private readonly storage: BufferStorage<T>;

  private flushInterval?: NodeJS.Timeout;
  private scheduledFlushTimer?: NodeJS.Timeout;
  private isFlushInProgress = false;
  private isRecoveryInProgress = false;

  constructor(
    private readonly redis: Redis,
    private readonly config: BufferConfig<T>,
  ) {
    this.logger = new Logger(`WriteBuffer:${config.name}`);
    this.storage = new BufferStorage<T>(redis, config.name);
  }

  // ============================================
  // Lifecycle - Caller controls
  // ============================================

  /**
   * Initialize buffer
   * - Sets up consumer group for stream (if using allow_all)
   * - Recovers from crash in background (non-blocking)
   * - Starts auto-flush interval (if enabled)
   *
   * Call in onModuleInit
   */
  async init(): Promise<void> {
    if (!this.isFlushEnabled()) {
      this.logger.log(`Buffer initialized (flush disabled)`);
      return;
    }

    // Initialize consumer group for stream
    if (this.config.duplicateStrategy === 'allow_all') {
      await this.storage.initConsumerGroup();
    }

    // Recover from crash in background (non-blocking)
    this.recoverInBackground();

    // Start auto-flush
    if (this.config.autoFlush !== false) {
      this.startAutoFlush();
    }

    this.logger.log(`Buffer initialized (flush enabled)`);
  }

  /**
   * Destroy buffer
   * - Stops auto-flush interval
   * - Clears scheduled flush timer
   *
   * Call in onModuleDestroy
   */
  destroy(): void {
    this.stopAutoFlush();
    this.clearScheduledFlush();
    this.logger.log(`Buffer destroyed`);
  }

  // ============================================
  // Public API
  // ============================================

  /**
   * Add records to buffer
   * Records are deduplicated based on keyExtractor and duplicateStrategy
   */
  async add(records: T[]): Promise<void> {
    if (records.length === 0) return;

    const strategy = this.config.duplicateStrategy || 'latest_wins';

    if (strategy === 'allow_all') {
      // Stream: no deduplication
      await this.storage.addToStream(records);
    } else if (strategy === 'merge' && this.config.mergeFn) {
      // Merge: read-modify-write for each record
      await this.addWithMerge(records);
    } else {
      // Hash: deduplicated by key
      const keyedRecords = records.map((record) => ({
        key: this.config.keyExtractor(record),
        data: record,
      }));
      await this.storage.addToHash(keyedRecords, strategy as 'latest_wins' | 'first_wins');
    }

    // this.logger.debug(`Buffered ${records.length} records (strategy: ${strategy})`);

    // Check if should trigger immediate flush
    if (this.isFlushEnabled() && this.config.autoFlush !== false) {
      await this.checkThresholdFlush();
    }
  }

  /**
   * Force flush buffer to database
   * Only works on flusher server (isFlushEnabled: true)
   */
  async flush(): Promise<FlushResult> {
    if (!this.isFlushEnabled()) {
      this.logger.warn('flush() called but isFlushEnabled=false');
      return { processed: 0, duration: 0 };
    }

    if (this.isRecoveryInProgress) {
      this.logger.debug('Recovery in progress, skipping flush');
      return { processed: 0, duration: 0 };
    }

    if (this.isFlushInProgress) {
      this.logger.debug('Flush already in progress, skipping');
      return { processed: 0, duration: 0 };
    }

    const startTime = Date.now();
    const lock = new DistributedLock(this.redis, this.storage.lockKey, this.config.name);

    const acquired = await lock.acquire();
    if (!acquired) {
      this.logger.debug('Another flusher is processing');
      return { processed: 0, duration: 0 };
    }

    this.isFlushInProgress = true;

    try {
      let totalProcessed = 0;

      // 1. Flush Hash buffer (deduplicated records)
      totalProcessed += await this.flushHashBuffer();

      // 2. Flush Stream buffer (non-deduplicated records)
      if (this.config.duplicateStrategy === 'allow_all') {
        totalProcessed += await this.flushStreamBuffer();
      }

      const duration = Date.now() - startTime;

      if (totalProcessed > 0) {
        this.logger.log(`Flushed ${totalProcessed} records in ${duration}ms`);
      }

      return { processed: totalProcessed, duration };
    } catch (error: any) {
      this.logger.error(`Flush failed: ${error.message}`, error.stack);
      throw error;
    } finally {
      this.isFlushInProgress = false;
      await lock.release();
    }
  }

  /**
   * Get current buffer size
   */
  async getSize(): Promise<BufferStats> {
    return this.storage.getStats();
  }

  /**
   * Clear all buffered records (admin/debug use)
   */
  async clear(): Promise<void> {
    await this.storage.clear();
    this.logger.log('Buffer cleared');
  }

  /**
   * Check if this buffer can flush to database
   */
  isFlushEnabled(): boolean {
    return this.config.isFlushEnabled === true;
  }

  /**
   * Get buffer name
   */
  getName(): string {
    return this.config.name;
  }

  /**
   * Get buffer config
   */
  getConfig(): BufferConfig<T> {
    return this.config;
  }

  // ============================================
  // Private - Hash Flush
  // ============================================

  private async flushHashBuffer(): Promise<number> {
    let totalProcessed = 0;
    const maxBatchSize = this.config.maxBatchSize || DEFAULT_MAX_BATCH_SIZE;

    // Step 1: Process any leftover data in hash_processing first
    // This can happen if previous flush hit maxBatchSize limit
    let hasProcessingData = await this.storage.hasHashProcessingData();
    let iterations = 0;

    while (hasProcessingData && iterations < MAX_HASH_PROCESSING_ITERATIONS) {
      iterations++;
      this.logger.debug(`Processing leftover data from hash_processing (iteration ${iterations})`);

      const { records, fields } = await this.storage.scanHashProcessingRecords(maxBatchSize);

      if (records.length === 0) {
        // No more records (shouldn't happen, but safety check)
        await this.storage.cleanupHashProcessing([]);
        break;
      }

      // Business logic callback
      await this.config.onFlush(records);
      totalProcessed += records.length;

      // Cleanup only processed records
      await this.storage.cleanupHashProcessing(fields);

      // Check if there's still more data
      hasProcessingData = await this.storage.hasHashProcessingData();

      // If we processed less than maxBatchSize, we're done with processing data
      if (records.length < maxBatchSize) {
        break;
      }
    }

    if (iterations >= MAX_HASH_PROCESSING_ITERATIONS) {
      this.logger.warn(
        `Reached max iterations (${MAX_HASH_PROCESSING_ITERATIONS}) for hash_processing. ` +
          `Remaining records will be processed in next flush.`,
      );
      // Don't move new data - let remaining processing data complete first
      return totalProcessed;
    }

    // Step 2: Move new data from hash to hash_processing (only if processing is empty)
    const hasNewData = await this.storage.moveHashToProcessing();
    if (!hasNewData) {
      return totalProcessed;
    }

    // Step 3: Process the newly moved data (up to maxBatchSize)
    const { records, fields } = await this.storage.scanHashProcessingRecords(maxBatchSize);

    if (records.length > 0) {
      // Business logic callback
      await this.config.onFlush(records);
      totalProcessed += records.length;
    }

    // Cleanup only processed records
    await this.storage.cleanupHashProcessing(fields);

    return totalProcessed;
  }

  // ============================================
  // Private - Stream Flush (with Consumer Groups)
  // ============================================

  private async flushStreamBuffer(): Promise<number> {
    // Read messages using consumer group
    const { messageIds, records } = await this.storage.readStreamMessages();

    if (records.length === 0) return 0;

    // Business logic callback
    await this.config.onFlush(records);

    // ACK only after successful processing
    // This is the key to crash safety - unACKed messages will be redelivered
    await this.storage.ackStreamMessages(messageIds);

    return records.length;
  }

  // ============================================
  // Private - Recovery
  // ============================================

  /**
   * Recover from crash
   * - Process leftover hash processing data
   * - Reclaim pending stream messages from crashed consumers
   */
  /**
   * Recover from crash
   * - Process leftover hash processing data
   * - Reclaim pending stream messages from crashed consumers
   */
  private async recover(): Promise<void> {
    // 1. Recover Hash processing data
    // Process in batches to respect maxBatchSize limit
    let hasHashProcessing = await this.storage.hasHashProcessingData();
    let iterations = 0;

    while (hasHashProcessing && iterations < MAX_HASH_PROCESSING_ITERATIONS) {
      iterations++;
      this.logger.warn(`Recovering hash data from previous crash (iteration ${iterations})...`);

      // Get max batch size from config
      const maxBatchSize = this.config.maxBatchSize || DEFAULT_MAX_BATCH_SIZE;

      const { records, fields } = await this.storage.scanHashProcessingRecords(maxBatchSize);

      if (records.length === 0) {
        // No more records
        await this.storage.cleanupHashProcessing([]);
        break;
      }

      try {
        await this.config.onFlush(records);
        this.logger.log(`Recovered ${records.length} hash records`);
      } catch (error: any) {
        this.logger.error(`Failed to recover hash records: ${error.message}`);
        // Don't cleanup - will retry on next flush
        return;
      }

      // Cleanup only processed records
      await this.storage.cleanupHashProcessing(fields);

      // Check if there's still more data
      hasHashProcessing = await this.storage.hasHashProcessingData();

      // If we processed less than maxBatchSize, we're done
      if (records.length < maxBatchSize) {
        break;
      }
    }

    if (iterations >= MAX_HASH_PROCESSING_ITERATIONS) {
      this.logger.warn(
        `Reached max recovery iterations (${MAX_HASH_PROCESSING_ITERATIONS}). ` +
          `Remaining records will be recovered in next init/flush.`,
      );
    }

    // 2. Reclaim pending stream messages from crashed consumers
    if (this.config.duplicateStrategy === 'allow_all') {
      const { messageIds, records } = await this.storage.reclaimPendingMessages();

      if (records.length > 0) {
        try {
          await this.config.onFlush(records);
          await this.storage.ackStreamMessages(messageIds);
          this.logger.log(`Recovered ${records.length} stream records`);
        } catch (error: any) {
          this.logger.error(`Failed to recover stream records: ${error.message}`);
          // Messages will be reclaimed again on next recovery
        }
      }
    }
  }

  /**
   * Run recovery in background (non-blocking)
   * Allows server to start quickly while recovery happens asynchronously
   */
  private recoverInBackground(): void {
    // Use setImmediate to defer execution to next event loop iteration
    setImmediate(async () => {
      this.isRecoveryInProgress = true;
      try {
        this.logger.log('Starting background recovery...');
        await this.recover();
        this.logger.log('Background recovery completed successfully');
      } catch (error: any) {
        this.logger.error(`Background recovery failed: ${error.message}`);
        // Recovery will be retried in next flush cycle
        // This is safe because:
        // 1. Hash processing data will be picked up by next flush
        // 2. Stream pending messages will be reclaimed on next recovery attempt
      } finally {
        this.isRecoveryInProgress = false;
      }
    });
  }

  // ============================================
  // Private - Auto-flush
  // ============================================

  /**
   * Check if batch size threshold reached and trigger flush
   */
  private async checkThresholdFlush(): Promise<void> {
    const maxBatchSize = this.config.maxBatchSize || DEFAULT_MAX_BATCH_SIZE;
    const { total } = await this.getSize();

    if (total >= maxBatchSize) {
      // Threshold reached - flush immediately
      this.clearScheduledFlush();
      this.logger.debug(`Threshold reached (${total} >= ${maxBatchSize}), triggering flush`);
      this.flush().catch((err) => {
        this.logger.error(`Threshold flush failed: ${err.message}`);
      });
    } else if (total > 0) {
      // Has data but below threshold - schedule flush after maxWaitMs
      this.scheduleFlush();
    }
  }

  /**
   * Schedule a flush after maxWaitMs if not already scheduled
   */
  private scheduleFlush(): void {
    // Don't schedule if already scheduled or if auto-flush interval is running
    if (this.scheduledFlushTimer || this.flushInterval) return;

    const maxWaitMs = this.config.maxWaitMs || DEFAULT_MAX_WAIT_MS;

    this.scheduledFlushTimer = setTimeout(async () => {
      this.scheduledFlushTimer = undefined;
      try {
        await this.flush();
      } catch (error: any) {
        this.logger.error(`Scheduled flush failed: ${error.message}`);
      }
    }, maxWaitMs);
  }

  /**
   * Clear scheduled flush timer
   */
  private clearScheduledFlush(): void {
    if (this.scheduledFlushTimer) {
      clearTimeout(this.scheduledFlushTimer);
      this.scheduledFlushTimer = undefined;
    }
  }

  /**
   * Start auto-flush interval
   */
  private startAutoFlush(): void {
    const maxWaitMs = this.config.maxWaitMs || DEFAULT_MAX_WAIT_MS;

    this.flushInterval = setInterval(async () => {
      if (this.isRecoveryInProgress) {
        this.logger.debug('Skipping auto-flush - recovery in progress');
        return;
      }

      if (this.isFlushInProgress) {
        this.logger.warn('Skipping auto-flush - previous flush still in progress');
        return;
      }

      try {
        const { total } = await this.getSize();
        if (total > 0) {
          await this.flush();
        }
      } catch (error: any) {
        this.logger.error(`Auto-flush failed: ${error.message}`);
      }
    }, maxWaitMs);

    this.logger.log(`Started auto-flush (every ${maxWaitMs}ms)`);
  }

  /**
   * Stop auto-flush interval
   */
  private stopAutoFlush(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = undefined;
      this.logger.log('Stopped auto-flush');
    }
  }

  // ============================================
  // Private - Merge Strategy
  // ============================================

  /**
   * Add records with merge strategy (read-modify-write)
   */
  private async addWithMerge(records: T[]): Promise<void> {
    const mergeFn = this.config.mergeFn!;

    for (const record of records) {
      const key = this.config.keyExtractor(record);
      await this.storage.addWithMerge(key, record, mergeFn);
    }
  }
}
