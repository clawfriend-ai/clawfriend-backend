import { Module, Global } from '@nestjs/common';
import { WriteBufferService } from './services';

/**
 * Write Buffer Module
 *
 * Provides Redis-based write buffering for database writes.
 *
 * Architecture:
 * - Multiple API/Consumer servers buffer writes to Redis
 * - Single Flusher server reads from Redis and writes to DB
 *
 * Features:
 * - Distributed lock with automatic extension
 * - Crash recovery (hash staging + stream consumer groups)
 * - Memory-efficient HSCAN for large datasets
 * - Configurable deduplication strategies
 * - Auto-flush based on time and batch size thresholds
 *
 * Usage:
 * 1. Import WriteBufferModule in your app module
 * 2. Inject WriteBufferService in your service
 * 3. Create buffers with createBuffer()
 * 4. Call init() on module init, destroy() on module destroy
 *
 * Example:
 * ```typescript
 * @Injectable()
 * export class MyService implements OnModuleInit, OnModuleDestroy {
 *   private buffer: TypedWriteBuffer<MyData>;
 *
 *   constructor(
 *     private readonly writeBufferService: WriteBufferService,
 *     private readonly configService: ConfigService,
 *   ) {}
 *
 *   async onModuleInit() {
 *     this.buffer = this.writeBufferService.createBuffer({
 *       name: 'my-data',
 *       keyExtractor: (d) => `${d.providerId}:${d.id}`,
 *       duplicateStrategy: 'latest_wins',
 *       maxWaitMs: 5000,
 *       maxBatchSize: 500,
 *       isFlushEnabled: this.configService.get('writeBuffer.isFlushEnabled', false),
 *       onFlush: async (records) => {
 *         // Your business logic here
 *         await this.repository.batchUpsert(records);
 *       },
 *     });
 *     await this.buffer.init();
 *   }
 *
 *   onModuleDestroy() {
 *     this.buffer?.destroy();
 *   }
 *
 *   async processData(data: MyData[]) {
 *     await this.buffer.add(data);
 *   }
 * }
 * ```
 *
 * Environment Variables:
 * - WRITE_BUFFER_FLUSH_ENABLED: Set to 'true' on flusher server only
 * - WRITE_BUFFER_MAX_WAIT_MS: Max time before auto-flush (default: 5000)
 * - WRITE_BUFFER_MAX_BATCH_SIZE: Max records before auto-flush (default: 1000)
 */
@Global()
@Module({
  providers: [WriteBufferService],
  exports: [WriteBufferService],
})
export class WriteBufferModule {}
