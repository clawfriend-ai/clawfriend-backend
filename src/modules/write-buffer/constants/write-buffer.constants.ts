/**
 * Redis key prefix for all write buffer keys
 */
export const REDIS_KEY_PREFIX = 'write_buffer';

/**
 * Default buffer options
 */
export const DEFAULT_MAX_WAIT_MS = 5000;
export const DEFAULT_MAX_BATCH_SIZE = 1000;

/**
 * Distributed lock configuration
 */
export const LOCK_TTL_SECONDS = 30;
export const LOCK_EXTEND_INTERVAL_MS = 10000;
/**
 * Maximum lock lifetime in milliseconds (5 minutes)
 * After this time, lock extension will stop to prevent infinite lock holding
 */
export const MAX_LOCK_LIFETIME_MS = 5 * 60 * 1000;

/**
 * Batch sizes for Redis operations
 */
export const HSCAN_BATCH_SIZE = 500;
export const STREAM_BATCH_SIZE = 1000;

/**
 * Maximum iterations for processing hash_processing to prevent infinite loops
 * If hash has more records than this * maxBatchSize, it will be split across multiple flush cycles
 */
export const MAX_HASH_PROCESSING_ITERATIONS = 20;

/**
 * Consumer group name for stream processing
 */
export const CONSUMER_GROUP = 'buffer-flushers';

/**
 * Time in ms before reclaiming pending messages from crashed consumers
 */
export const PENDING_MESSAGE_IDLE_MS = 60000;

/**
 * Max messages to reclaim at once
 */
export const RECLAIM_COUNT = 100;

/**
 * Max stream length before trimming
 */
export const STREAM_MAX_LEN = 10000;
