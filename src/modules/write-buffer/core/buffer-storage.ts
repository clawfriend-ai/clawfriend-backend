import { Logger } from '@nestjs/common';
import Redis from 'ioredis';
import {
  REDIS_KEY_PREFIX,
  HSCAN_BATCH_SIZE,
  STREAM_BATCH_SIZE,
  CONSUMER_GROUP,
  PENDING_MESSAGE_IDLE_MS,
  RECLAIM_COUNT,
  STREAM_MAX_LEN,
} from '../constants';
import { BufferedRecord, DuplicateStrategy } from '../types';

/**
 * Redis storage abstraction for write buffer
 *
 * Handles two storage modes:
 * - Hash: For deduplicated records (latest_wins, first_wins, merge)
 * - Stream: For non-deduplicated records (allow_all) with Consumer Groups
 */
export class BufferStorage<T> {
  private readonly logger: Logger;

  readonly hashKey: string;
  readonly streamKey: string;
  readonly hashProcessingKey: string;
  readonly lockKey: string;

  private consumerGroupInitialized = false;

  constructor(
    private readonly redis: Redis,
    private readonly bufferName: string,
  ) {
    this.logger = new Logger(`BufferStorage:${bufferName}`);

    const prefix = `${REDIS_KEY_PREFIX}:${bufferName}`;
    this.hashKey = `${prefix}:hash`;
    this.streamKey = `${prefix}:stream`;
    this.hashProcessingKey = `${prefix}:hash_processing`;
    this.lockKey = `${prefix}:lock`;
  }

  // ============================================
  // Hash Operations (for deduplicated records)
  // ============================================

  /**
   * Add records to hash with deduplication
   */
  async addToHash(
    records: Array<{ key: string; data: T }>,
    strategy: Exclude<DuplicateStrategy, 'allow_all' | 'merge'>,
  ): Promise<void> {
    if (records.length === 0) return;

    const pipeline = this.redis.pipeline();
    const timestamp = Date.now();

    for (const { key, data } of records) {
      const serialized = JSON.stringify({ data, timestamp } as BufferedRecord<T>);

      if (strategy === 'first_wins') {
        pipeline.hsetnx(this.hashKey, key, serialized);
      } else {
        // latest_wins (default)
        pipeline.hset(this.hashKey, key, serialized);
      }
    }

    await pipeline.exec();
  }

  /**
   * Add single record with merge strategy
   */
  async addWithMerge(
    key: string,
    data: T,
    mergeFn: (existing: T, incoming: T) => T,
  ): Promise<void> {
    const existing = await this.redis.hget(this.hashKey, key);
    const timestamp = Date.now();

    let finalData = data;
    if (existing) {
      const parsed = JSON.parse(existing) as BufferedRecord<T>;
      finalData = mergeFn(parsed.data, data);
    }

    await this.redis.hset(
      this.hashKey,
      key,
      JSON.stringify({ data: finalData, timestamp } as BufferedRecord<T>),
    );
  }

  /**
   * Atomically move hash to processing key for crash recovery
   * @returns true if data was moved, false if hash was empty
   */
  async moveHashToProcessing(): Promise<boolean> {
    try {
      await this.redis.rename(this.hashKey, this.hashProcessingKey);
      return true;
    } catch (error: any) {
      if (error.message?.includes('no such key')) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Scan records from processing hash using HSCAN for memory efficiency
   * @param maxRecords - Maximum number of records to return (prevents memory issues)
   * @returns records and their field keys for selective deletion
   */
  async scanHashProcessingRecords(
    maxRecords?: number,
  ): Promise<{ records: T[]; fields: string[] }> {
    const records: T[] = [];
    const fields: string[] = [];
    let cursor = '0';

    do {
      const [nextCursor, items] = await this.redis.hscan(
        this.hashProcessingKey,
        cursor,
        'COUNT',
        HSCAN_BATCH_SIZE,
      );
      cursor = nextCursor;

      // items = [field1, value1, field2, value2, ...]
      for (let i = 0; i < items.length; i += 2) {
        const field = items[i];
        const value = items[i + 1];

        try {
          const parsed = JSON.parse(value) as BufferedRecord<T>;
          records.push(parsed.data);
          fields.push(field);

          // Stop if reached max records
          if (maxRecords && records.length >= maxRecords) {
            this.logger.warn(
              `Reached max records limit (${maxRecords}), stopping scan. Remaining records will be processed in next flush.`,
            );
            return { records, fields };
          }
        } catch (error: any) {
          this.logger.error(`Failed to parse record: ${error.message}`);
        }
      }
    } while (cursor !== '0');

    return { records, fields };
  }

  /**
   * Cleanup processing hash after successful flush
   * @param fields - If provided, only delete these specific fields. Otherwise delete entire hash.
   */
  async cleanupHashProcessing(fields?: string[]): Promise<void> {
    if (!fields || fields.length === 0) {
      // No fields specified - delete entire hash (original behavior when all records processed)
      await this.redis.del(this.hashProcessingKey);
      return;
    }

    // Selective deletion - only remove processed records
    if (fields.length > 0) {
      await this.redis.hdel(this.hashProcessingKey, ...fields);
      this.logger.debug(`Deleted ${fields.length} processed fields from hash_processing`);
    }
  }

  /**
   * Check if there's leftover data in processing hash (crash recovery)
   */
  async hasHashProcessingData(): Promise<boolean> {
    const count = await this.redis.hlen(this.hashProcessingKey);
    return count > 0;
  }

  // ============================================
  // Stream Operations (for non-deduplicated records)
  // ============================================

  /**
   * Initialize consumer group for stream
   * Creates group if it doesn't exist
   */
  async initConsumerGroup(): Promise<void> {
    if (this.consumerGroupInitialized) return;

    try {
      // MKSTREAM creates the stream if it doesn't exist
      await this.redis.xgroup('CREATE', this.streamKey, CONSUMER_GROUP, '0', 'MKSTREAM');
      this.logger.log(`Created consumer group: ${CONSUMER_GROUP}`);
    } catch (error: any) {
      if (!error.message?.includes('BUSYGROUP')) {
        throw error;
      }
      // BUSYGROUP means group already exists - OK
    }

    this.consumerGroupInitialized = true;
  }

  /**
   * Add records to stream (no deduplication)
   */
  async addToStream(records: T[]): Promise<void> {
    if (records.length === 0) return;

    const pipeline = this.redis.pipeline();
    const timestamp = Date.now();

    for (const data of records) {
      const serialized = JSON.stringify({ data, timestamp } as BufferedRecord<T>);
      pipeline.xadd(this.streamKey, '*', 'record', serialized);
    }

    await pipeline.exec();
  }

  /**
   * Read messages from stream using consumer group
   * @returns message IDs and parsed records
   */
  async readStreamMessages(): Promise<{ messageIds: string[]; records: T[] }> {
    const consumerId = this.getConsumerId();
    const messageIds: string[] = [];
    const records: T[] = [];

    try {
      // '>' means only new messages not yet delivered to any consumer
      const response = await this.redis.xreadgroup(
        'GROUP',
        CONSUMER_GROUP,
        consumerId,
        'COUNT',
        STREAM_BATCH_SIZE,
        'STREAMS',
        this.streamKey,
        '>',
      );

      if (!response || response.length === 0) {
        return { messageIds, records };
      }

      // response format: [[streamKey, [[id, [field, value, ...]], ...]]]
      const streamData = response[0];
      if (!streamData || !streamData[1] || streamData[1].length === 0) {
        return { messageIds, records };
      }

      const messages = streamData[1] as [string, string[]][];

      for (const [id, fields] of messages) {
        messageIds.push(id);

        // fields = ['record', '{"data":...}']
        for (let i = 0; i < fields.length; i += 2) {
          if (fields[i] === 'record') {
            try {
              const parsed = JSON.parse(fields[i + 1]) as BufferedRecord<T>;
              records.push(parsed.data);
            } catch (error: any) {
              this.logger.error(`Failed to parse stream record: ${error.message}`);
            }
          }
        }
      }
    } catch (error: any) {
      if (error.message?.includes('NOGROUP')) {
        await this.initConsumerGroup();
        return { messageIds: [], records: [] };
      }
      throw error;
    }

    return { messageIds, records };
  }

  /**
   * Acknowledge stream messages after successful processing
   */
  async ackStreamMessages(messageIds: string[]): Promise<void> {
    if (messageIds.length === 0) return;

    await this.redis.xack(this.streamKey, CONSUMER_GROUP, ...messageIds);

    // Trim stream to prevent unbounded growth
    await this.redis.xtrim(this.streamKey, 'MAXLEN', '~', STREAM_MAX_LEN);
  }

  /**
   * Reclaim pending messages from crashed consumers
   * @returns message IDs and parsed records
   */
  async reclaimPendingMessages(): Promise<{ messageIds: string[]; records: T[] }> {
    const consumerId = this.getConsumerId();
    const messageIds: string[] = [];
    const records: T[] = [];

    try {
      // Auto-claim messages that have been pending for > PENDING_MESSAGE_IDLE_MS
      const claimed = await this.redis.xautoclaim(
        this.streamKey,
        CONSUMER_GROUP,
        consumerId,
        PENDING_MESSAGE_IDLE_MS,
        '0-0',
        'COUNT',
        RECLAIM_COUNT,
      );

      // claimed format: [nextCursor, [[id, [field, value, ...]], ...], deletedIds]
      const claimedMessages = claimed as [string, [string, string[]][], string[]];
      if (claimedMessages && claimedMessages[1] && claimedMessages[1].length > 0) {
        this.logger.warn(
          `Reclaimed ${claimedMessages[1].length} pending messages from crashed consumers`,
        );

        for (const [id, fields] of claimedMessages[1]) {
          messageIds.push(id);

          for (let i = 0; i < fields.length; i += 2) {
            if (fields[i] === 'record') {
              try {
                const parsed = JSON.parse(fields[i + 1]) as BufferedRecord<T>;
                records.push(parsed.data);
              } catch (error: any) {
                this.logger.error(`Failed to parse reclaimed record: ${error.message}`);
              }
            }
          }
        }
      }
    } catch (error: any) {
      if (!error.message?.includes('NOGROUP')) {
        this.logger.error(`Failed to reclaim pending messages: ${error.message}`);
      }
    }

    return { messageIds, records };
  }

  // ============================================
  // Stats & Cleanup
  // ============================================

  /**
   * Get current buffer statistics
   */
  async getStats(): Promise<{ hash: number; stream: number; total: number }> {
    const [hash, stream, hashProcessing] = await Promise.all([
      this.redis.hlen(this.hashKey),
      this.redis.xlen(this.streamKey),
      this.redis.hlen(this.hashProcessingKey),
    ]);
    // Include hash_processing in total count
    return { hash, stream, total: hash + stream + hashProcessing };
  }

  /**
   * Clear all buffer data (admin/debug use)
   */
  async clear(): Promise<void> {
    await Promise.all([
      this.redis.del(this.hashKey),
      this.redis.del(this.streamKey),
      this.redis.del(this.hashProcessingKey),
    ]);
  }

  /**
   * Get unique consumer ID for this process
   */
  private getConsumerId(): string {
    return `consumer-${process.pid}`;
  }
}
