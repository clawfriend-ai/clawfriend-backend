# Write Buffer Guide

Redis-based write buffering system for high-throughput database writes.

## Overview

The Write Buffer module provides a mechanism to buffer database writes through Redis, enabling:
- **Reduced DB contention** from concurrent writes
- **Automatic deduplication** of records
- **Crash recovery** - data persists in Redis until successfully written to DB
- **Distributed processing** - multiple servers can write to buffer, single server flushes to DB

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Multiple API/Consumer Servers                 │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │ Server 1 │  │ Server 2 │  │ Server 3 │  │ Server N │        │
│  │saveV4()  │  │saveV4()  │  │saveV4()  │  │saveV4()  │        │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘        │
│       │             │             │             │               │
│       └─────────────┴──────┬──────┴─────────────┘               │
│                            ▼                                    │
│                    ┌──────────────┐                             │
│                    │ Redis Buffer │                             │
│                    │ (Hash/Stream)│                             │
│                    └──────┬───────┘                             │
│                           │                                     │
│                           ▼                                     │
│                    ┌──────────────┐                             │
│                    │Flusher Server│  (WRITE_BUFFER_FLUSH_ENABLED=true)
│                    │ flushV4()    │                             │
│                    └──────┬───────┘                             │
│                           │                                     │
│                           ▼                                     │
│                    ┌──────────────┐                             │
│                    │  PostgreSQL  │                             │
│                    └──────────────┘                             │
└─────────────────────────────────────────────────────────────────┘
```

## Environment Variables

```bash
# ===========================================
# Write Buffer Configuration
# ===========================================

# Enable flush on this server instance
# IMPORTANT: Only ONE server should have this set to true
# - API/Consumer servers: false (buffer to Redis only)
# - Flusher server: true (read from Redis, write to DB)
WRITE_BUFFER_FLUSH_ENABLED=false

# Max time before auto-flush (milliseconds)
# Default: 5000 (5 seconds)
WRITE_BUFFER_MAX_WAIT_MS=5000

# Max records before auto-flush
# Default: 1000
WRITE_BUFFER_MAX_BATCH_SIZE=1000

# Auto-flush when threshold reached (only if FLUSH_ENABLED=true)
# Default: true
WRITE_BUFFER_AUTO_FLUSH=true
```

## Deployment Configuration

### Development (Single Server)

```bash
# .env
WRITE_BUFFER_FLUSH_ENABLED=true
WRITE_BUFFER_MAX_WAIT_MS=5000
WRITE_BUFFER_MAX_BATCH_SIZE=500
```

### Production (Multiple Servers)

**API Servers (multiple instances)**
```bash
WRITE_BUFFER_FLUSH_ENABLED=false
```

**Consumer Servers (multiple instances)**
```bash
WRITE_BUFFER_FLUSH_ENABLED=false
```

**Flusher Server (single instance)**
```bash
WRITE_BUFFER_FLUSH_ENABLED=true
WRITE_BUFFER_MAX_WAIT_MS=5000
WRITE_BUFFER_MAX_BATCH_SIZE=1000
```

## Usage

### Creating a Buffer

```typescript
import { WriteBufferService, TypedWriteBuffer } from '@shared/write-buffer';

@Injectable()
export class MyService implements OnModuleInit, OnModuleDestroy {
  private buffer: TypedWriteBuffer<MyData> | null = null;

  constructor(
    private readonly writeBufferService: WriteBufferService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    if (!this.writeBufferService.isAvailable()) {
      return; // Redis not available
    }

    this.buffer = this.writeBufferService.createBuffer<MyData>({
      name: 'my-buffer',
      keyExtractor: (record) => `${record.providerId}:${record.id}`,
      duplicateStrategy: 'latest_wins',
      maxWaitMs: this.configService.get('writeBuffer.maxWaitMs', 5000),
      maxBatchSize: this.configService.get('writeBuffer.maxBatchSize', 500),
      isFlushEnabled: this.configService.get('writeBuffer.isFlushEnabled', false),
      autoFlush: true,
      onFlush: async (records) => {
        await this.processRecords(records);
      },
    });

    await this.buffer.init();
  }

  onModuleDestroy() {
    this.buffer?.destroy();
  }

  async addToBuffer(records: MyData[]) {
    await this.buffer?.add(records);
  }
}
```

### Buffer Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `name` | string | required | Unique buffer name (used for Redis keys) |
| `keyExtractor` | function | required | Function to extract unique key from record |
| `duplicateStrategy` | string | `'latest_wins'` | How to handle duplicates: `'latest_wins'`, `'first_wins'`, `'allow_all'`, `'merge'` |
| `mergeFn` | function | - | Required if `duplicateStrategy` is `'merge'` |
| `maxWaitMs` | number | 5000 | Max time before auto-flush (ms) |
| `maxBatchSize` | number | 1000 | Max records before auto-flush |
| `isFlushEnabled` | boolean | false | Whether this instance can flush to DB |
| `autoFlush` | boolean | true | Enable auto-flush on threshold |
| `onFlush` | function | required | Callback to process flushed records |

### Duplicate Strategies

- **`latest_wins`**: New record overwrites existing (default)
- **`first_wins`**: Keep first record, ignore subsequent
- **`allow_all`**: No deduplication (uses Redis Stream)
- **`merge`**: Merge records using custom `mergeFn`

## Features

### Distributed Lock

Prevents multiple flusher instances from processing the same buffer:
- Lock TTL: 30 seconds
- Auto-extends during long operations
- Safe release with ownership check

### Crash Recovery

- **Hash buffers**: Atomic rename to processing key, cleanup after success
- **Stream buffers**: Consumer groups with message acknowledgment and auto-reclaim

### Memory Efficiency

- Uses `HSCAN` to iterate large hashes in batches (500 records)
- Streams read in batches (1000 records)
- Prevents loading entire buffer into memory

## Monitoring

### Get Buffer Stats

```typescript
const stats = await buffer.getSize();
// { hash: 100, stream: 0, total: 100 }
```

### Force Flush (Admin)

```typescript
await buffer.flush();
```

## Redis Keys

The module uses the following Redis key patterns:

```
write_buffer:{name}:hash           # Hash storage for deduplicated records
write_buffer:{name}:stream         # Stream storage for non-deduplicated records
write_buffer:{name}:hash_processing # Temporary key during flush
write_buffer:{name}:lock           # Distributed lock
```

## Best Practices

1. **Single Flusher**: Only one server should have `WRITE_BUFFER_FLUSH_ENABLED=true`
2. **Batch Size**: Tune `maxBatchSize` based on your DB capacity
3. **Wait Time**: Balance between latency and batch efficiency
4. **Key Design**: Use composite keys for proper deduplication (e.g., `providerId:eventId`)
5. **Error Handling**: Implement retry logic in `onFlush` callback
6. **Monitoring**: Track buffer size and flush duration
