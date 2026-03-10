import { Injectable, Inject, Optional, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_WRITE_BUFFER_CLIENT } from '@shared/cache/redis-cache/redis-cache.provider';
import { BufferConfig } from '../types';
import { TypedWriteBuffer } from '../core';

/**
 * Write Buffer Service
 *
 * Factory service for creating typed write buffers.
 * Each buffer is independent and manages its own lifecycle.
 *
 * Usage:
 * ```typescript
 * @Injectable()
 * export class MyService implements OnModuleInit, OnModuleDestroy {
 *   private myBuffer: TypedWriteBuffer<MyData>;
 *
 *   constructor(private readonly writeBufferService: WriteBufferService) {}
 *
 *   async onModuleInit() {
 *     this.myBuffer = this.writeBufferService.createBuffer({
 *       name: 'my-data',
 *       keyExtractor: (d) => d.id,
 *       duplicateStrategy: 'latest_wins',
 *       isFlushEnabled: this.configService.get('writeBuffer.isFlushEnabled'),
 *       onFlush: async (records) => {
 *         // Your business logic here
 *       },
 *     });
 *     await this.myBuffer.init();
 *   }
 *
 *   onModuleDestroy() {
 *     this.myBuffer?.destroy();
 *   }
 *
 *   async addData(data: MyData[]) {
 *     await this.myBuffer.add(data);
 *   }
 * }
 * ```
 */
@Injectable()
export class WriteBufferService {
  private readonly logger = new Logger(WriteBufferService.name);
  private readonly buffers = new Map<string, TypedWriteBuffer<any>>();

  constructor(@Optional() @Inject(REDIS_WRITE_BUFFER_CLIENT) private readonly redis: Redis | null) {
    if (this.redis) {
      this.logger.log('WriteBufferService initialized with Redis');
    } else {
      this.logger.warn('WriteBufferService initialized without Redis - buffering disabled');
    }
  }

  /**
   * Create a typed write buffer
   *
   * @param config Buffer configuration
   * @returns TypedWriteBuffer instance
   * @throws Error if Redis is not available
   *
   * Note: Caller is responsible for calling init() and destroy()
   */
  createBuffer<T>(config: BufferConfig<T>): TypedWriteBuffer<T> {
    if (!this.redis) {
      throw new Error(
        'Redis client not available. WriteBufferService requires Redis to be configured.',
      );
    }

    // Check if buffer with same name already exists
    if (this.buffers.has(config.name)) {
      this.logger.warn(`Buffer "${config.name}" already exists, returning existing instance`);
      return this.buffers.get(config.name) as TypedWriteBuffer<T>;
    }

    const buffer = new TypedWriteBuffer<T>(this.redis, config);
    this.buffers.set(config.name, buffer);

    this.logger.log(`Created buffer: ${config.name}`);
    return buffer;
  }

  /**
   * Get an existing buffer by name
   *
   * @param name Buffer name
   * @returns TypedWriteBuffer instance or undefined if not found
   */
  getBuffer<T>(name: string): TypedWriteBuffer<T> | undefined {
    return this.buffers.get(name) as TypedWriteBuffer<T> | undefined;
  }

  /**
   * Check if a buffer exists
   *
   * @param name Buffer name
   * @returns true if buffer exists
   */
  hasBuffer(name: string): boolean {
    return this.buffers.has(name);
  }

  /**
   * Get all registered buffer names
   *
   * @returns Array of buffer names
   */
  getBufferNames(): string[] {
    return Array.from(this.buffers.keys());
  }

  /**
   * Check if Redis is available for buffering
   *
   * @returns true if Redis is configured
   */
  isAvailable(): boolean {
    return !!this.redis;
  }

  /**
   * Get Redis client (for advanced use cases)
   *
   * @returns Redis client or null if not available
   */
  getRedisClient(): Redis | null {
    return this.redis;
  }
}
